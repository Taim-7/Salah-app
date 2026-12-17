package app.salah.prayer;
import android.content.*;
import android.app.Application;
import android.appwidget.*;
import android.os.*;
import android.view.*;
import android.util.*;
import android.widget.*;
import android.graphics.*;
import java.io.*;
import java.util.*;
import java.time.*;
import java.lang.reflect.*;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.*;
import org.robolectric.shadows.ShadowAppWidgetManager;
import static org.junit.Assert.*;
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@org.robolectric.annotation.Config(sdk={30,35}, qualifiers="en-rGB-xhdpi",shadows={WidgetUiTest.CaptureManager.class})
public class WidgetUiTest {
  static int selected;
  static int testWidth, testHeight;
  static Map<Integer,RemoteViews> captured=new HashMap<>();
  static String[] names={"Remembrance","NextPrayer","PrayerCountdown","Timetable","Dashboard"};
  static int[][][] bounds={
    {{118,62},{146,90},{175,124},{218,148},{250,165},{288,185}},
    {{110,52},{132,58},{174,65},{190,65},{218,75},{286,92}},
    {{100,38},{138,38},{183,38},{208,38},{222,52}},
    {{152,112},{180,135},{210,120},{264,146},{320,174}},
    {{182,112},{218,112},{218,144},{260,166},{330,192}} };
  @Implements(AppWidgetManager.class)
  public static class CaptureManager extends ShadowAppWidgetManager {
    @Implementation public void updateAppWidget(int[] ids,RemoteViews views){ for(int id:ids) captured.put(id,views); }
    @Implementation public void updateAppWidget(int id,RemoteViews views){ captured.put(id,views); }
    @Implementation public Bundle getAppWidgetOptions(int id) {
      Bundle args=new Bundle();
      if(id==selected) {
        args.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,testWidth);
        args.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,testHeight);
      }
      return args;
    }
    @Implementation public int[] getAppWidgetIds(ComponentName c) {
      if(selected>0 && !c.getClassName().endsWith("$"+names[selected-1])) return new int[0];
      for(int i=0;i<names.length;i++) if(c.getClassName().endsWith("$"+names[i])) return new int[]{i+1};
      return new int[0];
    }
  }
  Application app;
  long fixtureNow;
  int checked=0,checks=0,failures=0;
  String label="";
  String out=System.getProperty("out");
  long day=Instant.parse("2026-11-29T00:00:00Z").toEpochMilli();
  @Before public void init(){
    app=RuntimeEnvironment.getApplication();
    Shadows.shadowOf(app).grantPermissions(android.Manifest.permission.ACCESS_COARSE_LOCATION);
    captured.clear();
    selected=0;
    if (out==null) out="build/salah-widget-renders";
    if (Build.VERSION.SDK_INT<31) out+="-legacy";
    new File(out).mkdirs();
  }
  JSONObject plan(boolean ar,boolean estimate) throws Exception {
    JSONObject place=Wire.json("location","Derry","timeZone","Europe/London","lat",54.99,"lng",-7.3,"accuracy",9,"fixedAt",day);
    JSONObject settings=Wire.json("activeSource","angles","timeFormat","12","ishaLimit","half",
            "method","15-13","highLatRule","seventh","fajrAngle",15,"ishaAngle",13,
            "soundChoice","adhan-abu-bakr","reminderEnabled",false,"reminderLead",15,"mute",false);
    JSONArray days=new JSONArray(),events=new JSONArray();
    for(int d=0;d<3;d++){
      long start=day+(d*86400000L);
      String date=LocalDate.parse("2026-11-29").plusDays(d).toString();
      JSONArray times=new JSONArray(),estimated=new JSONArray();
      for(int i=0;i<6;i++){
        String prayer=WidgetPrayerTimes.PRAYERS[i];
        long at=start+new int[]{374,474,751,945,1011,1143}[i]*60000L;
        times.put(at); estimated.put(estimate && (i==0||i==5));
        if(i==1)continue;
        events.put(Wire.json("id",date+":"+prayer,"date",date,"kind","start","prayer",prayer,"at",at,"target",at,
          "until",at+120000L,"isha",null,"source","angles","estimated",estimate && (i==0||i==5),"muted",false));
      }
      days.put(Wire.json("date",date,"times",times,"estimated",estimated,"ishaEnd",start+1470*60000L,
          "sunset",start+1011*60000L,"hijri",ar?"١٩ جمادى الآخرة ١٤٤٨":"19 Jumada al-Akhirah 1448",
          "nextHijri",ar?"٢٠ جمادى الآخرة ١٤٤٨":"20 Jumada al-Akhirah 1448"));
    }
    return Wire.json("generatedAt",day,"place",place,"settings",settings,"waitingProvider",false,
       "events",events,"widgetDays",days,"widgetPlace",ar?"ديري":"Derry");
  }
  void set(boolean ar,boolean estimate,String palette,boolean horizon) throws Exception {
    app.getSharedPreferences("device-settings",0).edit().putString("palette",palette)
       .putString("widgetLayout",horizon?"horizon":"timeline").commit();
    JSONObject p=plan(ar,estimate);
    new AlertPlan(p);
    app.getSharedPreferences("prayer-alerts",0).edit().putBoolean("showPrayerStatus",false)
       .putString("language",ar?"ar":"en").putString("plan",p.toString()).commit();
    assertNotNull(new AlarmScheduler(app).readPlan());
    assertTrue(new AlarmScheduler(app).hasLocation());
  }
  RemoteViews choose(int i,int w,int h) throws Exception {
    if(Build.VERSION.SDK_INT<31) {
      selected=i+1;testWidth=w;testHeight=h;
      try {SalahHomeWidgets.refresh(app,fixtureNow);} finally { selected=0; }
    }
    RemoteViews orig=captured.get(i+1);
    assertNotNull("Missing "+names[i],orig);
    Parcel p=Parcel.obtain(); orig.writeToParcel(p,0); p.setDataPosition(0);
    RemoteViews rv=RemoteViews.CREATOR.createFromParcel(p); p.recycle();
    if(Build.VERSION.SDK_INT<31)return rv;
    Method sel=RemoteViews.class.getDeclaredMethod("getRemoteViewsToApply",Context.class,SizeF.class);
    sel.setAccessible(true);
    return (RemoteViews)sel.invoke(rv,app,new SizeF(w,h));
  }
  void failCheck(String s){ failures++; if(failures<200)System.out.println("CHECK "+label+" "+s); }
  void walk(View v){
    if(v.getVisibility()!=View.VISIBLE)return;
    if(v instanceof ViewGroup g){for(int i=0;i<g.getChildCount();i++)walk(g.getChildAt(i));}
    if(v instanceof TextView t && t.getText().length()>0){
      checks++;
      String id=app.getResources().getResourceEntryName(t.getId());
      String info=id+" ["+t.getText().toString().replace('\n',' ')+"] "+t.getWidth()+"x"+t.getHeight()+" @"+(t.getTextSize()/2);
      var l=t.getLayout();
      if(t.getWidth()==0||t.getHeight()==0||l==null){failCheck(info+" empty");return;}
      if(l.getHeight()>t.getHeight()+1)failCheck(info+" heights "+l.getHeight());
      for(int i=0;i<l.getLineCount();i++){
        if(l.getEllipsisCount(i)>0&&!id.equals("widgetLocation"))failCheck(info+" ellipsis");
        if(l.getLineMax(i)>t.getWidth()+1)failCheck(info+" width "+l.getLineMax(i));
      }
      if(l.getLineCount()>t.getMaxLines())failCheck(info+" lines "+l.getLineCount());
    }
  }
  View render(String name, RemoteViews rv,int w,int h,boolean save,boolean validate) throws Exception {
    label=name;checked++;
    AppWidgetHostView host=new AppWidgetHostView(app);
    View v=rv.apply(app,host);
    v.measure(View.MeasureSpec.makeMeasureSpec(w*2,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(h*2,View.MeasureSpec.EXACTLY));
    v.layout(0,0,w*2,h*2);
    if(validate)walk(v);
    if(save){
      Bitmap b=Bitmap.createBitmap(w*2,h*2,Bitmap.Config.ARGB_8888);
      v.draw(new Canvas(b));
      try(FileOutputStream fos=new FileOutputStream(out+"/"+name+".png")) { b.compress(Bitmap.CompressFormat.PNG,100,fos); }
      b.recycle();
    }
    return v;
  }
  @Test public void providers()throws Exception {
    set(false,false,"midnight",false);
    SalahHomeWidgets.Provider[] providers={new SalahHomeWidgets.Remembrance(),new SalahHomeWidgets.NextPrayer(),
      new SalahHomeWidgets.PrayerCountdown(),new SalahHomeWidgets.Timetable(),new SalahHomeWidgets.Dashboard()};
    for(int i=0;i<providers.length;i++){
      SalahHomeWidgets.Provider p=providers[i]; AppWidgetManager m=AppWidgetManager.getInstance(app);
      captured.clear();p.onUpdate(app,m,new int[]{i+1});assertEquals(5,captured.size());
      captured.clear();p.onAppWidgetOptionsChanged(app,m,i+1,new Bundle());assertEquals(5,captured.size());
      captured.clear();p.onDisabled(app);assertEquals(5,captured.size());
    }
  }
  @Test public void render() throws Exception {
    for(boolean ar:new boolean[]{false,true}){
      String lang=ar?"ar":"en";
      for(int minute:new int[]{800,930,960,1100,1190,1436,70,605,1441}){
        set(ar,minute!=800,"midnight",false); long now=day+minute*60000L;
        SalahHomeWidgets.refresh(app,fixtureNow=now);
        assertEquals(5,captured.size());
        for(int i=0;i<names.length;i++)for(int[] size: bounds[i]){
          int w=size[0],h=size[1];String name=lang+"-"+minute+"-"+names[i]+"-"+w+"x"+h;
          View v=render(name,choose(i,w,h),w,h,minute==800||minute==1190||minute==960,true);
          assertEquals(name+" direction",ar?View.LAYOUT_DIRECTION_RTL:View.LAYOUT_DIRECTION_LTR,v.getLayoutDirection());
          assertTrue(name+" tap",v.hasOnClickListeners());
          if(i==2||i==4){
            Chronometer c=v.findViewById(R.id.widgetCountdown);
            long until=SalahHomeWidgets.nextPrayer(new AlarmScheduler(app).readPlan(),now).at-now;
            assertTrue(c.isCountDown());assertEquals(until,c.getBase()-SystemClock.elapsedRealtime(),1000);
          }
        }
      }
      Shadows.shadowOf(app).denyPermissions(android.Manifest.permission.ACCESS_COARSE_LOCATION,android.Manifest.permission.ACCESS_FINE_LOCATION);
      SalahHomeWidgets.refresh(app,fixtureNow=day+800*60000L);
      for(int i=0;i<names.length;i++)for(int[] size:bounds[i]){
        int w=size[0],h=size[1];
        View v=render(lang+"-empty-"+names[i]+"-"+w+"x"+h,choose(i,w,h),w,h,true,true);
        if(i==1||i==2||i==4)assertEquals(ar?"افتح التطبيق":"Open Salah",((TextView)v.findViewById(R.id.widgetPrimary)).getText().toString());
      }
      Shadows.shadowOf(app).grantPermissions(android.Manifest.permission.ACCESS_COARSE_LOCATION);
    }
    for(String palette:new String[]{"ocean","sand","forest","slate","midnight"})for(boolean horizon:new boolean[]{false,true}){
      set(false,false,palette,horizon);SalahHomeWidgets.refresh(app,fixtureNow=day+800*60000L);
      for(int i=0;i<names.length;i++){
        int[] size=bounds[i][bounds[i].length-1];
        render(palette+"-"+horizon+"-"+names[i],choose(i,size[0],size[1]),size[0],size[1],true,true);
      }
    }
    System.out.println("RENDER: "+checked+" widgets, "+checks+" text runs, "+failures+" fit warnings.");
    assertEquals(0,failures);
  }
  @Test public void picker() throws Exception {
    String[] types={"card","next","countdown","timetable","dashboard"};
    int[][] b={{156,94},{188,70},{144,42},{254,140},{275,154}};
    for(boolean ar:new boolean[]{false,true}){
      RuntimeEnvironment.setQualifiers(ar?"ar-rSA-xhdpi":"en-rGB-xhdpi");
      for(int i=0;i<types.length;i++){
        String type=types[i];
        int res=app.getResources().getIdentifier("widget_preview_"+(type.equals("timetable")?"grid":type),"layout",app.getPackageName());
        if(res==0)res=app.getResources().getIdentifier("widget_preview_"+type,"layout",app.getPackageName());
        render((ar?"ar":"en")+"-picker-"+type,new RemoteViews(app.getPackageName(),res),b[i][0],b[i][1],true,true);
      }
    }
    System.out.println("PICKER: "+checked+" widgets, "+checks+" text runs, "+failures+" fit warnings.");
    assertEquals(0,failures);
  }
}
