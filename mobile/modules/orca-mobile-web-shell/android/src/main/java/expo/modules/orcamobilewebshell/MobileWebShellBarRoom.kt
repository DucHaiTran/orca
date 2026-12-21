package expo.modules.orcamobilewebshell

/** The page's one-way report of where its bar has room for the shell's Recent: a number, never page text. */
internal const val MOBILE_WEB_SHELL_BAR_OBJECT = "orcaShellBar"

// A page element that wants no Recent over it while it is mounted, e.g. a composer image preview.
private const val HIDE_RECENT = "document.querySelector('[data-orca-shell-recent=\"hide\"]')"

/** Recent's place, and how the page's bar looks there: its Back's opacity and whether it takes taps. */
internal data class MobileWebShellBarSlot(val x: Double, val opacity: Double, val tappable: Boolean)

/** Reads a report, `x` or `x,opacity,tappable`; anything but plain finite numbers is dropped. */
internal fun mobileWebShellBarSlot(message: String?): MobileWebShellBarSlot? {
  if (message == null || message.length > 48) return null
  val parts = message.split(',')
  val x = parts[0].toDoubleOrNull()?.takeIf { it.isFinite() } ?: return null
  if (parts.size == 1) return MobileWebShellBarSlot(x, 1.0, true)
  if (parts.size != 3) return null
  val opacity = parts[1].toDoubleOrNull()?.takeIf { it.isFinite() }?.coerceIn(0.0, 1.0) ?: return null
  val tappable = when (parts[2]) {
    "1" -> true
    "0" -> false
    else -> return null
  }
  return MobileWebShellBarSlot(x, opacity, tappable)
}

/**
 * Moves the page's own button out of the spot the shell draws Recent on. Pages come from the host, so an
 * older desktop's bar still has a button there; a page that leaves the spot empty is not touched.
 * Only numbers reach the script.
 */
internal fun mobileWebShellBarRoomScript(x: Double, y: Double, toX: Double): String? {
  if (!x.isFinite() || !y.isFinite() || !toX.isFinite()) return null
  return "$BAR_ROOM_SCRIPT($x,$y,$toX)"
}

/**
 * Keeps reporting Recent's centre on the page's bar: far right on a bar with nothing there, else second from
 * the right, with any other button moved beside Back. -1: the page draws its own Recent. -2: no bar in reach.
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

private val BAR_ROOM_SCRIPT = """
  (function(x,y,toX){
  if(window.__orcaBarRoom)window.__orcaBarRoom();
  if(x<0||!document.body)return;
  var moved=[],timer=0;
  function place(){
    timer=0;
    if($HIDE_RECENT){var out=window.$MOBILE_WEB_SHELL_BAR_OBJECT;if(out)out.postMessage('-1');return}
    moved=moved.filter(function(b){return b.isConnected});
    var hit=document.elementFromPoint(x,y);
    var b=hit&&hit.closest('[role="button"],button');
    if(!b||moved.indexOf(b)>=0)return;
    var r=b.getBoundingClientRect(),c=(r.left+r.right)/2;
    if(r.width>72||Math.abs(c-x)>12)return;
    b.style.transform='translateX('+(toX-c)+'px)';
    moved.push(b);
  }
  var watch=new MutationObserver(function(){if(!timer)timer=setTimeout(place,80)});
  watch.observe(document.body,{childList:true,subtree:true});
  window.__orcaBarRoom=function(){
    watch.disconnect();clearTimeout(timer);window.__orcaBarRoom=null;
    moved.forEach(function(b){b.style.transform=''});
  };
  place();
  })
""".trimIndent()

// Each pass starts from the page's own layout, so a tab that drops or adds a button needs no bookkeeping.
private val BAR_WATCH_SCRIPT = """
  (function(y,backX,rightX,step){
  if(window.__orcaBarRoom)window.__orcaBarRoom();
  if(!document.body)return;
  var moved=[],soon=0,settled=0;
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
  function report(x){var out=window.$MOBILE_WEB_SHELL_BAR_OBJECT;if(out)out.postMessage(x>=0?x+','+look():String(x))}
  function restore(){moved.forEach(function(b){b.style.transform=''});moved=[]}
  function occupied(){
    var h=hitAt(rightX);
    if(!h)return null;
    var c=controlAt(rightX);
    if(c)return c;
    if(h.closest('svg,img'))return h;
    var text=Array.prototype.some.call(h.childNodes,function(n){return n.nodeType===3&&n.data.trim()});
    return text&&box(h).left>innerWidth/2?h:null;
  }
  function place(){
    if($HIDE_RECENT)return report(-1);
    // Under a menu the bar is only covered: what was moved stays moved.
    if(!small(controlAt(backX)))return report(-2);
    restore();
    var last=occupied();
    if(last&&last.closest('[data-testid="recent-button"]'))return report(-1);
    if(!last)return report(rightX);
    var r=box(last),spot=r.width<=72?rightX-step:r.left-step/2-4,aside=[];
    for(var x=spot;x>innerWidth/2;x-=step){
      var b=controlAt(x);
      if(!b||b===last||!small(b)||aside.indexOf(b)>=0)break;
      if(b.closest('[data-testid="recent-button"]'))return report(-1);
      aside.unshift(b);
    }
    aside.forEach(function(b,i){
      var c=box(b);
      b.style.transform='translateX('+(backX+step*(i+1)-(c.left+c.right)/2)+'px)';
    });
    moved=aside;
    report(spot);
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
    clearTimeout(soon);clearTimeout(settled);window.__orcaBarRoom=null;restore();
  };
  place();
  })
""".trimIndent()
