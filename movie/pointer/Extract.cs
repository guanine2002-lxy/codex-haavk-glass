using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32;
using System.Collections.Generic;
using System.Web.Script.Serialization;

// Reads a local cursor bitmap or the standard I-beam resource only. No screen DC.
class Extract {
 [StructLayout(LayoutKind.Sequential)] struct Info {public int type,x,y;public IntPtr mask,color;}
 [StructLayout(LayoutKind.Sequential)] struct Description { public int type,width,height,stride; public ushort planes,bpp; public IntPtr data; }
 [DllImport("user32.dll",EntryPoint="LoadImageW",CharSet=CharSet.Unicode)] static extern IntPtr LoadFile(IntPtr instance,string path,uint type,int width,int height,uint mode);
 [DllImport("user32.dll",EntryPoint="LoadImageW")] static extern IntPtr LoadStock(IntPtr instance,IntPtr id,uint type,int width,int height,uint mode);
 [DllImport("user32.dll")] static extern IntPtr CopyImage(IntPtr cur,uint type,int width,int height,uint mode);
 [DllImport("user32.dll")] static extern bool DestroyCursor(IntPtr cur);
 [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr cur,out Info res);
 [DllImport("gdi32.dll",EntryPoint="GetObjectW")] static extern int GetObjectInfo(IntPtr bitmap,int size,out Description desc);
 [DllImport("gdi32.dll")] static extern int GetBitmapBits(IntPtr bitmap,int size,[Out] byte[] bits);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr bitmap);
 const uint Cursor=2,LR_LOADFROMFILE=16, LR_SHARED=32768;
 static int Expand(int channel, int alpha) { return alpha==0?0:Math.Min(255,(channel*255+alpha/2)/alpha); }
 static int Bit(byte[] data, int row,int col,int stride){ return (data[row*stride+col/8]>>(7-col%8))&1; }
 static void Main(){
  var json=new Dictionary<string,object>();
  var kinds=new[]{"Arrow","IBeam","Hand"};
  var sizes=new[]{32,40,48};
  using(var config=Registry.CurrentUser.OpenSubKey(@"Control Panel\Cursors",false))
  using(var sheet=new Bitmap(604,540))
  using(var g=Graphics.FromImage(sheet)){
   g.Clear(Color.FromArgb(14,39,51));g.InterpolationMode=InterpolationMode.NearestNeighbor;g.PixelOffsetMode=PixelOffsetMode.Half;
   int row=0;
   foreach(var kind in kinds) {
    var label=kind.ToLowerInvariant();
    string file=(string)config.GetValue(kind,"");
    if (file==""&&kind!="IBeam")throw new Exception("Unexpected system scheme");
    if(file!=""&&!file.EndsWith(".cur",StringComparison.OrdinalIgnoreCase)) throw new Exception("Nonstandard cursor scheme");
    var records=new Dictionary<int,object>();
    var recordList=new Dictionary<string,object>();
    json[label]=recordList;
    int col=0;
    foreach(int size in sizes) {
     IntPtr cursor;
     if(file==""){
       var stock=LoadStock(IntPtr.Zero,new IntPtr(32513),Cursor,0,0,LR_SHARED);
       cursor=CopyImage(stock,Cursor,size,size,0);
     }else cursor=LoadFile(IntPtr.Zero,file,Cursor,size,size,LR_LOADFROMFILE);
     Info info;
     if(cursor==IntPtr.Zero || !GetIconInfo(cursor,out info))throw new Exception("Cursor load failed");
     try{
      Description d;
      bool color=info.color!=IntPtr.Zero;
      var native=color?info.color:info.mask;
      if(GetObjectInfo(native,Marshal.SizeOf(typeof(Description)),out d)==0||d.width!=size||d.height!=(color?size:2*size)||d.bpp!=(color?32:1))throw new Exception("Unexpected cursor format");
      var bits=new byte[d.stride*d.height];
      if(GetBitmapBits(native,bits.Length,bits)!=bits.Length) throw new Exception("Cursor read failed");
      int x0=size,y0=size,x1=0,y1=0,n=0;
      using(var bitmap=new Bitmap(size,size,PixelFormat.Format32bppArgb))
      using(var mask=new Bitmap(size,size,PixelFormat.Format32bppArgb)){
       for(int y=0;y<size;y++) for(int x=0;x<size;x++) {
        Color px;
        if(color){
         int pos=y*d.stride+x*4;
         int a=bits[pos+3];
         px=Color.FromArgb(a,Expand(bits[pos+2],a),Expand(bits[pos+1],a),Expand(bits[pos],a));
        }else{
         int and=Bit(bits,y,x,d.stride);
         int xor=Bit(bits,y+size,x,d.stride);
         if(and==0)throw new Exception("I-beam expected a pure inversion mask");
         px=xor==1?Color.White:Color.Transparent;
         mask.SetPixel(x,y,px);
        }
        if(px.A!=0){bitmap.SetPixel(x,y,px);x0=Math.Min(x0,x);y0=Math.Min(y0,y);x1=Math.Max(x1,x+1);y1=Math.Max(y1,y+1);n++;}
       }
       if(n<10)throw new Exception("Empty cursor");
       string name=label+"-"+size+".png";
       bitmap.Save(name,ImageFormat.Png);
       string maskname=label+"-mask-"+size+".png";
       if(!color)mask.Save(maskname,ImageFormat.Png);
       var rec=new {x=info.x,y=info.y,width=size,height=size,png=name,mask=(color?null:maskname),ink=new[]{x0,y0,x1-x0,y1-y0},source=file==""?"IDC_IBEAM":Path.GetFileName(file)};
       records.Add(size,rec);recordList.Add(size.ToString(),rec);
       Console.WriteLine("{0} hotspot={1},{2} box={3},{4} {5}x{6} n={7}",name,info.x,info.y,x0,y0,x1-x0,y1-y0,n);
       int bx=col*202+9,by=row*180+10;
       g.DrawImage(bitmap,new Rectangle(bx,by,size*3,size*3),0,0,size,size,GraphicsUnit.Pixel);
       g.DrawImageUnscaled(bitmap,bx+151,by+5);
      }
     }finally{
      if(info.mask!=IntPtr.Zero)DeleteObject(info.mask);if(info.color!=IntPtr.Zero)DeleteObject(info.color);DestroyCursor(cursor);
     }
     col++;
    }
    row++;
   }
   sheet.Save("preview.png",ImageFormat.Png);
  }
  File.WriteAllText("hotspots.json",new JavaScriptSerializer().Serialize(json),new UTF8Encoding(false));
 }
}
