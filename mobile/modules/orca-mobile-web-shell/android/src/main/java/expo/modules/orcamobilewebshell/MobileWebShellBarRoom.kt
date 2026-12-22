package expo.modules.orcamobilewebshell

/** The page's one-way report of where its bar has room for the shell's Recent: a number, never page text. */
internal const val MOBILE_WEB_SHELL_BAR_OBJECT = "orcaShellBar"

// A page element that wants no Recent over it while mounted, or any page's full-screen image viewer.
private const val HIDE_RECENT = "(document.querySelector('[data-orca-shell-recent=\"hide\"]')||$IMAGE_VIEWER_STAGE)"

/** Recent's place, how the page's bar looks there (its Back's opacity, whether it takes taps), and how many
 * of the page's buttons were moved aside for it. */
internal data class MobileWebShellBarSlot(
  val x: Double,
  val opacity: Double,
  val tappable: Boolean,
  val moved: Int
)

/** Reads a report, `x` or `x,opacity,tappable,moved`; anything but plain finite numbers is dropped. */
internal fun mobileWebShellBarSlot(message: String?): MobileWebShellBarSlot? {
  if (message == null || message.length > 48) return null
  val parts = message.split(',')
  val x = parts[0].toDoubleOrNull()?.takeIf { it.isFinite() } ?: return null
  if (parts.size == 1) return MobileWebShellBarSlot(x, 1.0, true, 0)
  if (parts.size != 4) return null
  val opacity = parts[1].toDoubleOrNull()?.takeIf { it.isFinite() }?.coerceIn(0.0, 1.0) ?: return null
  val tappable = when (parts[2]) {
    "1" -> true
    "0" -> false
    else -> return null
  }
  val moved = parts[3].toIntOrNull()?.takeIf { it >= 0 } ?: return null
  return MobileWebShellBarSlot(x, opacity, tappable, moved)
}

/**
 * Keeps reporting Recent's centre on the page's bar: far right on a bar with nothing there, else second from
 * the right, with any other button moved beside Back. -1: the page draws its own Recent, shows an image,
 * or slid its bar aside for a side bar.
 * -2: no bar in reach.
 */
internal fun mobileWebShellBarWatchScript(
  y: Double,
  backX: Double,
  rightX: Double,
  step: Double
): String? {
  if (!y.isFinite() || !backX.isFinite() || !rightX.isFinite() || !step.isFinite()) return null
  return "$BAR_WATCH_SCRIPT($y,$backX,$rightX,$step)"
}

internal const val MOBILE_WEB_SHELL_BAR_STOP_SCRIPT = "window.__orcaBarRoom&&window.__orcaBarRoom()"

// Each pass starts from the page's own layout, so a tab that drops or adds a button needs no bookkeeping.
private val BAR_WATCH_SCRIPT = """
  (function(y,backX,rightX,step){
  if(window.__orcaBarRoom)window.__orcaBarRoom();
  if(!document.body)return;
  var STEADY_MS=60,EMPTY_MS=450,moved=[],back=null,soon=0,settled=0,steady=0,seen=null,since=0,told=null;
  function hitAt(x){return document.elementFromPoint(x,y)}
  function controlAt(x){var h=hitAt(x);return h&&h.closest('[role="button"],[role="link"],button,a')}
  function box(e){return e.getBoundingClientRect()}
  function small(e){return e&&box(e).width<=72}
  // How the bar looks at Back: its opacity, any dim layer laid over it, and whether it takes taps.
  function look(){
    var b=controlAt(backX);if(!b)return '1,1';
    var o=1,tap=!b.closest('[aria-disabled="true"],[disabled]');
    for(var e=b;e&&e!==document.documentElement;e=e.parentElement){
      var s=getComputedStyle(e);o*=parseFloat(s.opacity)||0;
      if(s.pointerEvents==='none')tap=false;
      for(var k=e.lastElementChild;k&&k!==b;k=k.previousElementSibling){
        if(k.contains(b)||k.style.pointerEvents!=='none'||k.style.position!=='absolute')break;
        var ks=getComputedStyle(k);
        if(ks.backgroundColor==='rgb(0, 0, 0)')o*=1-(parseFloat(ks.opacity)||0);
      }
    }
    return Math.round(o*100)/100+','+(tap?1:0);
  }
  function report(x){var out=window.$MOBILE_WEB_SHELL_BAR_OBJECT;if(out)out.postMessage(x>=0?x+','+look()+','+moved.length:String(x))}
  function restore(){moved.forEach(function(m){m[0].style.transform=''})}
  function move(){moved.forEach(function(m){m[0].style.transform=m[1]})}
  function occupied(){
    var h=hitAt(rightX);
    if(!h)return null;
    var c=controlAt(rightX);
    if(c)return c;
    if(h.closest('svg,img'))return h;
    var text=Array.prototype.some.call(h.childNodes,function(n){return n.nodeType===3&&n.data.trim()});
    return text&&box(h).left>innerWidth/2?h:null;
  }
  // Where Recent goes on the bar as it stands, and the buttons to move aside for it.
  function measure(){
    var last=occupied();
    if(last&&last.closest('[data-testid="recent-button"]'))return {x:-1,aside:[]};
    if(!last)return {x:rightX,aside:[]};
    var r=box(last),spot=r.width<=72?rightX-step:r.left-step/2-4,aside=[];
    for(var x=spot;x>innerWidth/2;x-=step){
      var b=controlAt(x);
      if(!b||b===last||!small(b)||aside.indexOf(b)>=0)break;
      if(b.closest('[data-testid="recent-button"]'))return {x:-1,aside:[]};
      aside.unshift(b);
    }
    return {x:spot,aside:aside.map(function(b,i){
      var c=box(b);
      return [b,'translateX('+(backX+step*(i+1)-(c.left+c.right)/2)+'px)'];
    })};
  }
  // The page slid its bar aside, as for a side bar: its Back is on screen or past the edge, but not in its place.
  function slid(){
    if(!back||!back.isConnected)return false;
    var at=controlAt(backX),r=box(back);
    if(at!==back&&small(at))return false;
    return r.width>0&&Math.abs((r.left+r.right)/2-backX)>12;
  }
  function place(){
    if($HIDE_RECENT)return report(-1);
    if(slid()){told=seen=-1;return report(-1)}
    // Under a menu the bar is only covered: what was moved stays moved.
    if(!small(controlAt(backX)))return report(-2);
    restore();
    var next=measure(),now=performance.now();
    if(next.x!==seen){seen=next.x;since=now}
    // A bar still sliding in or filling up reads as empty on the right, so that answer has to last.
    var left=next.x===told||next.x===-1?0:since+(next.x===rightX?EMPTY_MS:STEADY_MS)-now;
    if(left<=0){back=controlAt(backX);moved=next.aside;told=next.x;report(told)}
    else{clearTimeout(steady);steady=setTimeout(place,left)}
    move();
    // What this pass wrote is not the page changing.
    watch.takeRecords();
  }
  // The second pass is for a slide that ends without touching the document's tree.
  function changed(){
    if(!soon)soon=setTimeout(function(){soon=0;place()},80);
    clearTimeout(settled);settled=setTimeout(place,450);
  }
  var watch=new MutationObserver(changed);
  watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style','aria-disabled','disabled']});
  addEventListener('resize',changed);
  document.addEventListener('touchend',changed,{capture:true,passive:true});
  window.__orcaBarRoom=function(){
    watch.disconnect();removeEventListener('resize',changed);
    document.removeEventListener('touchend',changed,{capture:true});
    clearTimeout(soon);clearTimeout(settled);clearTimeout(steady);window.__orcaBarRoom=null;restore();
  };
  place();
  })
""".trimIndent()
