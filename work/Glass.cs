// SPDX-License-Identifier: AGPL-3.0-only
// Session launcher for the reviewed SuperSgdk Liquid Glass command-line loader.
// This program never quits an application or changes any Windows startup setting.
using System;
using System.IO;
using System.Linq;
using System.Management;
using System.Text;
using System.Text.RegularExpressions;
using System.Diagnostics;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Threading;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Map=System.Collections.Generic.Dictionary<string,object>;

internal static class Glass {
    const string Family="OpenAI.Codex_2p2nqsd0c76g0";
    const string AppId=Family+"!App";
    const string Flags="--remote-debugging-port=9223 --remote-debugging-address=127.0.0.1";
    const string Build="HAAVK_BUILD_ID";
    const string BundleHash="GLASS_RUNTIME_SHA256";
    const string Node=@"C:\Program Files\nodejs\node.exe";
    const string NodeHash="9A4EB5F1C29C6A2E93852EAD46B999E284A6A5CA8BAB4D4E241D587D025A52DE";
    const string Label="Codex · 哈夫克";
    const string CloseHelp="请从托盘完全退出 ChatGPT，再用「Codex · 哈夫克」快捷方式启动。";
    static readonly string Home=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Folder=Path.Combine(Home,"LiquidGlass");
    static readonly string Log=Path.Combine(Home,"启动状态.txt");
    static readonly int Session=Process.GetCurrentProcess().SessionId;
    static string app,step="检查运行环境";
    static bool readOnly,manual,started;
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
    static void Info(string message){
        string line=DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")+"  "+message;
        Console.WriteLine(line);
        if(readOnly)return;
        try{File.AppendAllText(Log,line+Environment.NewLine,new UTF8Encoding(true));}
        catch(UnauthorizedAccessException){}catch(IOException){}
    }
    static bool Same(string a,string b){return string.Equals(a,b,StringComparison.OrdinalIgnoreCase);}
    static void Verify(string path,string expected){
        if(!File.Exists(path))throw new IOException("缺少 "+Path.GetFileName(path)+"，请核对安装目录。");
        using(var file=File.OpenRead(path))using(var sha=SHA256.Create()){
            if(!Same(BitConverter.ToString(sha.ComputeHash(file)).Replace("-",""),expected))
                throw new IOException(Path.GetFileName(path)+" 已变化，需先核对新版本。");
        }
    }
    static void VerifyFiles(){
        foreach(var name in new[]{"BUILD_FLAVOR","ELECTRON_RENDERER_URL","CODEX_ELECTRON_USER_DATA_PATH","ELECTRON_RUN_AS_NODE","NODE_OPTIONS","NODE_PATH"})
            if(!String.IsNullOrEmpty(Environment.GetEnvironmentVariable(name)))throw new Exception("请从普通桌面环境启动，检测到 "+name+"。");
        Verify(Node,NodeHash);
        Verify(Path.Combine(Folder,@"scripts\cdp-client.mjs"),"FCAF7AB2E67260320271C1AFD25FF87525448FDBAA6307A649DD62C222DECC21");
        Verify(Path.Combine(Folder,@"scripts\codex-skin.mjs"),"5CC8E3032BFBBA66D186E34387E391B3332A9906A9F621982B7176DBD1A5ED39");
        Verify(Path.Combine(Folder,@"dist\codex-glass.runtime.js"),BundleHash);
    }
    static int Child(string file,string args,string cwd,int timeout,out string text,out string error){
        var info=new ProcessStartInfo(file,args){UseShellExecute=false,WorkingDirectory=cwd,CreateNoWindow=true,
            RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
        using(var p=Process.Start(info)){
            var o=p.StandardOutput.ReadToEndAsync();var e=p.StandardError.ReadToEndAsync();
            if(!p.WaitForExit(timeout))throw new TimeoutException("等待响应超时，未自动重试。");
            text=o.Result.Trim();error=e.Result.Trim();return p.ExitCode;
        }
    }
    static string Query(string command){
        string result,err;
        int code=Child(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
            "-NoProfile -NonInteractive -Command \"[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);$ErrorActionPreference='Stop';"+command+"\"",
            Environment.SystemDirectory,20000,out result,out err);
        if(code!=0)throw new Exception("Windows 未能核验"+step+"，已停止。");
        return result;
    }
    static string InstalledApp(){
        // Resolve the registered package on every invocation. Never execute files from WindowsApps directly.
        string path=Query("$pkgs=@(Get-AppxPackage -Name 'OpenAI.Codex' | Where-Object {$_.PackageFamilyName -eq '"+Family+"' -and $_.Status -eq 'Ok'});"+
            "if($pkgs.Count -ne 1){exit 2};$pkg=$pkgs[0];"+
            "$entries=@((Get-AppxPackageManifest -Package $pkg.PackageFullName).Package.Applications.Application | Where-Object {$_.Id -eq 'App'});"+
            "if($entries.Count -ne 1){exit 3};[IO.Path]::GetFullPath((Join-Path $pkg.InstallLocation $entries[0].Executable))");
        if(!Path.IsPathRooted(path)||!File.Exists(path)||!Regex.IsMatch(path,@"\\OpenAI\.Codex_[0-9.]+_[^\\]+__2p2nqsd0c76g0\\app\\ChatGPT\.exe$",RegexOptions.IgnoreCase))
            throw new Exception("应用包的注册路径或主程序名称已变化，需要检查兼容性。");
        return path;
    }
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]
    static extern int GetPackageFamilyName(IntPtr process,ref int capacity,StringBuilder name);
    static bool IsApp(Process p){
        try{
            if(p==null||p.HasExited||p.SessionId!=Session||!Same(p.MainModule.FileName,app))return false;
            int n=160;var family=new StringBuilder(n);
            return GetPackageFamilyName(p.Handle,ref n,family)==0&&Same(family.ToString(),Family);
        }catch{return false;}
    }
    [ComImport,Guid("2e941141-7f97-4756-ba1d-9decde894a3d"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivation {
        [PreserveSig] int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)]string appId,
            [MarshalAs(UnmanagedType.LPWStr)]string arguments,uint options,out uint processId);
    }
    static int Launch(){
        object instance=Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("45ba127d-10a8-46ea-8ab7-56ea9078943c"),true));
        try{
            uint id;
            int hr=((IActivation)instance).ActivateApplication(AppId,Flags,0,out id);
            Marshal.ThrowExceptionForHR(hr);
            if(id==0)throw new Exception("Windows 未返回启动进程。");
            return checked((int)id);
        }finally{Marshal.FinalReleaseComObject(instance);}
    }
    static bool RootRole(string line){
        return !String.IsNullOrWhiteSpace(line)&&!Regex.IsMatch(line,@"(?:^|\s)""?--(?:type(?:=|\s)|open-skydive(?:\s|""|$)|crashpad-handler(?:\s|$))",RegexOptions.IgnoreCase);
    }
    static bool SkinMode(string line){
        return Regex.IsMatch(line,@"(?:^|\s)--remote-debugging-port=9223(?=\s|$)")&&
            Regex.IsMatch(line,@"(?:^|\s)--remote-debugging-address=127\.0\.0\.1(?=\s|$)");
    }
    static Dictionary<int,bool> Roots(){
        var roots=new Dictionary<int,bool>();
        var query="SELECT ProcessId,ExecutablePath,CommandLine FROM Win32_Process WHERE Name='ChatGPT.exe' AND SessionId="+Session;
        using(var search=new ManagementObjectSearcher(query))using(var rows=search.Get()){
            foreach(ManagementObject row in rows)using(row){
                string cmd=row["CommandLine"] as string;
                if(!Same(row["ExecutablePath"] as string,app)||!RootRole(cmd))continue;
                int pid=Convert.ToInt32(row["ProcessId"]);
                try{using(var p=Process.GetProcessById(pid)){
                    if(!IsApp(p))throw new Exception("无法确认主进程身份，未连接。");
                    roots[pid]=SkinMode(cmd);
                }}catch(ArgumentException){}
            }
        }
        return roots;
    }
    static bool Busy(){return IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners().Any(e=>e.Port==9223);}
    static void VerifyOwner(Process p){
        step="本机连接";
        if(!IsApp(p))throw new Exception("Codex 主进程已更换或退出。");
        string owner=Query("$l=@(Get-NetTCPConnection -State Listen -LocalPort 9223 -ErrorAction SilentlyContinue);"+
            "if($l.Count -ne 1 -or $l[0].LocalAddress -ne '127.0.0.1'){exit 1};$l[0].OwningProcess");
        var roots=Roots();
        if(owner!=p.Id.ToString()||!IsApp(p)||roots.Count!=1||!roots.ContainsKey(p.Id)||!roots[p.Id])
            throw new Exception("连接归属不匹配，未操作其他应用。");
    }
    static int SingleRoot(Dictionary<int,bool> roots){
        if(roots.Count!=1)throw new Exception("需要唯一的 Codex 主实例，请检查打开的窗口。");
        int pid=roots.Keys.Single();
        if(!roots[pid])throw new Exception("当前为普通启动，未启用皮肤连接。"+CloseHelp);
        return pid;
    }
    static Process Target(bool existingOnly){
        var roots=Roots();
        if(roots.Count!=0)return Process.GetProcessById(SingleRoot(roots));
        if(existingOnly)throw new Exception("没有已启动的皮肤会话，未启动新窗口。");
        if(Busy())throw new Exception("本机 9223 端口已被占用，没有启动新窗口。");
        step="注册应用激活";
        var before=new HashSet<int>();
        foreach(var p in Process.GetProcessesByName("ChatGPT"))using(p){before.Add(p.Id);}
        DateTime requested=DateTime.UtcNow;
        int activated=Launch();started=true;
        Info("已请求 Windows 激活 Codex，返回进程 "+activated+"。本次连接仅限 127.0.0.1:9223。");
        var watch=Stopwatch.StartNew();
        while(watch.ElapsedMilliseconds<45000){
            if(Busy()){
                roots=Roots();
                if(roots.Count>0){
                    int id=SingleRoot(roots);
                    if(before.Contains(id))throw new Exception("实例已更换，本次未加载。");
                    var p=Process.GetProcessById(id);
                    if(!IsApp(p)||p.StartTime.ToUniversalTime()<requested.AddSeconds(-1)){
                        p.Dispose();throw new Exception("新进程未通过身份与时间验证。");
                    }
                    return p;
                }
            }
            Thread.Sleep(400);
        }
        throw new Exception("未等到 Codex 的本机连接。");
    }
    static object Field(Map obj,string key){object value;return obj!=null&&obj.TryGetValue(key,out value)?value:null;}
    static Map ObjectField(Map obj,string key){return Field(obj,key) as Map;}
    static bool Yes(Map obj,string key){return true.Equals(Field(obj,key));}
    static int Count(Map obj,string key){object v=Field(obj,key);return v is int?(int)v:0;}
    enum Decision{Apply,Current,Disabled}
    static Decision Select(Map record){
        if(false.Equals(Field(record,"runtimePresent")))return Decision.Apply;
        var s=ObjectField(record,"status");
        if(!Yes(record,"runtimePresent")||!Yes(s,"liveHost")||!Yes(s,"mounted"))throw new Exception("未确认皮肤控制器状态，保留原有界面。");
        if(false.Equals(Field(s,"active"))||false.Equals(Field(ObjectField(s,"settings"),"enabled")))return Decision.Disabled;
        if(!Yes(s,"active"))throw new Exception("无法确定皮肤开关状态。");
        string id=Field(s,"buildId") as string;
        if(id==Build)return Decision.Current;
        if((id!=null&&id.StartsWith("haavk-",StringComparison.Ordinal))||String.Equals(Field(s,"centerIcon") as string,"鲨鱼粒子图形",StringComparison.Ordinal))return Decision.Apply;
        throw new Exception("已有未知版本控制器，未覆盖它。");
    }
    static Map RunLoader(Process p,bool apply){
        VerifyOwner(p);
        step=apply?"加载皮肤":"读取皮肤状态";
        VerifyFiles();
        var watch=Stopwatch.StartNew();
        while(true){
            if(!IsApp(p))throw new Exception("Codex 主进程已退出。");
            string output,err;
            int code=Child(Node,@"scripts\codex-skin.mjs "+(apply?"--apply":"--inspect")+" --port 9223 --timeout-ms "+(apply?"25000":"5000"),
                Folder,apply?95000:18000,out output,out err);
            if(code==0){
                if(!IsApp(p))throw new Exception("应用状态发生变化。");
                return Json.Deserialize<Map>(output);
            }
            if(!apply&&started&&watch.ElapsedMilliseconds<30000&&err.Contains("Expected exactly one Codex main renderer, found 0.")){
                Thread.Sleep(500);continue;
            }
            if(code==2)throw new Exception("结果不明确，已停止且不会重复加载。");
            if(err.Contains("Expected exactly one Codex main renderer"))throw new Exception("未能识别唯一的主界面，请关闭多余 Codex 窗口。");
            throw new Exception("皮肤工具返回 "+code+"，请检查客户端版本与主窗口。");
        }
    }
    static void Report(Map state,bool applied){
        var s=ObjectField(state,"status");
        var m=ObjectField(s,"matched");
        if(applied&&!Yes(state,"applied"))throw new Exception("加载器未确认皮肤成功挂载。");
        var choice=Select(state);
        if(choice==Decision.Disabled){Info("已按上次选择保留关闭状态。按 Ctrl+Alt+Shift+G 开启。");return;}
        if(choice!=Decision.Current||Count(m,"main")<1)throw new Exception("未确认更新后的主界面与皮肤版本。");
        Info(Build+(applied?" 已加载":" 已在运行，保留当前动画")+"。主界面 "+Count(m,"main")+"，输入区 "+Count(m,"composer")+"。哈夫克标志"+(Yes(s,"markMounted")?"已挂载":"关闭或等待界面显示")+"。");
    }
    static void Run(bool existingOnly,bool checkOnly){
        VerifyFiles();
        step="已注册的 Codex 包";app=InstalledApp();
        step="Codex 主实例";
        if(checkOnly){
            var roots=Roots();
            if(roots.Count==0){
                if(Busy())throw new Exception("端口已被占用。");
                Info("通过文件和安装包检查。当前应用未启动。");return;
            }
            using(var p=Process.GetProcessById(SingleRoot(roots)))VerifyOwner(p);
            Info("已核对包、文件及本机监听归属。未启动或连接应用。");return;
        }
        using(var target=Target(existingOnly)){
            // A newly activated process has no skin yet. Its loader already waits for the
            // main renderer and DOM. Avoid a second full port check and discovery pass.
            if(started){Report(RunLoader(target,true),true);return;}
            var state=RunLoader(target,false);
            if(Select(state)==Decision.Apply)Report(RunLoader(target,true),true);
            else Report(state,false);
        }
    }
    static void Assert(bool passed){if(!passed)throw new Exception("模拟测试失败。");}
    static void SelfTest(){
        Assert(RootRole("ChatGPT.exe")&&!RootRole("ChatGPT.exe --type=renderer")&&!RootRole("ChatGPT.exe --open-skydive")&&!RootRole(null));
        Assert(SkinMode("ChatGPT.exe "+Flags)&&!SkinMode("ChatGPT.exe --remote-debugging-port=9223"));
        Assert(SingleRoot(new Dictionary<int,bool>{{321,true}})==321);
        foreach(var roots in new[]{new Dictionary<int,bool>(),new Dictionary<int,bool>{{123,false}},new Dictionary<int,bool>{{123,true},{456,true}}}){
            bool refused=false;try{SingleRoot(roots);}catch{refused=true;}Assert(refused);
        }
        Assert(Select(new Map{{"runtimePresent",false}})==Decision.Apply);
        var s=new Map{{"active",true},{"mounted",true},{"liveHost",true},{"centerIcon","鲨鱼粒子图形"}};
        var state=new Map{{"runtimePresent",true},{"status",s}};
        Assert(Select(state)==Decision.Apply);
        s["buildId"]=Build;Assert(Select(state)==Decision.Current);
        s["active"]=false;Assert(Select(state)==Decision.Disabled);
        s["active"]=true;s["settings"]=new Map{{"enabled",false}};Assert(Select(state)==Decision.Disabled);
        s["liveHost"]=false;
        bool rejected=false;try{Select(state);}catch{rejected=true;}Assert(rejected);
        Info("主进程、端口标记、初次加载、旧版替换、重复启动、保留关闭状态和失败保护检查通过。");
    }
    [STAThread] static int Main(string[] args){
        try{Console.OutputEncoding=Encoding.UTF8;}catch(IOException){}
        manual=args.Length==0;
        string arg=manual?"":args[0];
        readOnly=arg=="--check"||arg=="--selftest";
        try{
            if(args.Length>1||(!manual&&!readOnly&&arg!="--sync-existing"))return 64;
            if(arg=="--selftest"){SelfTest();return 0;}
            bool first;
            using(var mutex=new Mutex(true,@"Local\LuxCodexGlassLauncher_1c652f8e",out first)){
                if(!first){Info("启动器已在运行，不重复加载。");return 3;}
                Run(arg=="--sync-existing",arg=="--check");GC.KeepAlive(mutex);
            }
            return 0;
        }catch(Exception ex){
            string reason=ex is ArgumentException||ex is InvalidOperationException?"返回值无法解析或应用状态已发生变化。":ex.Message;
            string message=step+"失败 (0x"+ex.HResult.ToString("X8")+")。"+reason+
                (started?"\n请完全退出并从原图标重开，以结束本机调试连接。":"");
            Info(message);
            if(manual)MessageBox.Show(message,Label,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            return 1;
        }
    }
}
