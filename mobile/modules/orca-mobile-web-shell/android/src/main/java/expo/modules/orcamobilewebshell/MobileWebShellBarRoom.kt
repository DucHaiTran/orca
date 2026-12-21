package expo.modules.orcamobilewebshell

/**
 * Moves the page's own button out of the spot the shell draws Recent on. Pages come from the host, so an
 * older desktop's bar still has a button there; a page that leaves the spot empty is not touched.
 * Only numbers reach the script.
 */
internal fun mobileWebShellBarRoomScript(x: Double, y: Double, toX: Double): String? {
  if (!x.isFinite() || !y.isFinite() || !toX.isFinite()) return null
  return "$BAR_ROOM_SCRIPT($x,$y,$toX)"
}

private val BAR_ROOM_SCRIPT = """
  (function(x,y,toX){
  if(window.__orcaBarRoom)window.__orcaBarRoom();
  if(x<0||!document.body)return;
  var moved=[],timer=0;
  function place(){
    timer=0;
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
