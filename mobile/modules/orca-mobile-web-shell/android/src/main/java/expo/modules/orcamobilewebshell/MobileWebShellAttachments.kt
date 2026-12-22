package expo.modules.orcamobilewebshell

/** The page's one-way report of which composer image its viewer shows: two counts, never page text. */
internal const val MOBILE_WEB_SHELL_ATTACHMENTS_OBJECT = "orcaShellAttachments"

/** The page's full-screen image viewer; its pan surface is the only modal element styled this way. */
internal const val IMAGE_VIEWER_STAGE =
  "document.querySelector('[aria-modal=\"true\"] div[style*=\"touch-action: none\"][style*=\"user-select: none\"]')"

internal data class MobileWebShellAttachmentShown(val index: Int, val count: Int)

/** Reads `index,count`; a count of 0 is no composer image on show. */
internal fun mobileWebShellAttachmentShown(message: String?): MobileWebShellAttachmentShown? {
  if (message == null || message.length > 16) return null
  val parts = message.split(',').map { it.toIntOrNull() ?: return null }
  if (parts.size != 2) return null
  val (index, count) = parts
  if (count == 0) return MobileWebShellAttachmentShown(0, 0)
  return if (index in 0 until count) MobileWebShellAttachmentShown(index, count) else null
}

/**
 * Gives an older desktop's page what its composer image viewer lacks: a swipe between the attached images,
 * their count for the shell to draw, and a remove. Steps and removes by pressing the page's own thumbnails.
 * A page that marks its own gallery (see shell-recent-hide) is left alone.
 */
internal val MOBILE_WEB_SHELL_ATTACHMENTS_SCRIPT = """
  (function(){
  if(window.__orcaAttachments||!document.body)return;
  var BUTTON='[role="button"],button',opened=null,said='',soon=0,drag=null;
  function stage(){return $IMAGE_VIEWER_STAGE}
  function own(){return document.querySelector('[data-orca-shell-recent="hide"]')}
  // A composer image: a button around a picture, then the small remove badge.
  function isThumb(e){
    var a=e.firstElementChild,b=e.lastElementChild;
    return !!a&&a!==b&&a.matches(BUTTON)&&!!a.querySelector('img')&&b.matches(BUTTON)&&b.offsetWidth>0&&b.offsetWidth<=24;
  }
  function thumbOf(target){
    for(var e=target,i=0;e&&e!==document.body&&i<8;e=e.parentElement,i++)if(isThumb(e))return e;
    return null;
  }
  function thumbs(){
    return opened&&opened.isConnected?Array.prototype.filter.call(opened.parentElement.children,isThumb):[];
  }
  function shown(){
    var s=opened&&stage();
    if(!s||own())return null;
    var set=thumbs(),i=set.indexOf(opened),img=s.querySelector('img');
    if(i<0||(img&&img.src!==opened.querySelector('img').src))return null;
    return {stage:s,set:set,index:i};
  }
  function report(){
    soon=0;
    var now=shown(),next=now?now.index+','+now.set.length:'0,0';
    if(next===said)return;
    said=next;
    var out=window.$MOBILE_WEB_SHELL_ATTACHMENTS_OBJECT;if(out)out.postMessage(next);
  }
  function changed(){if(!soon)soon=requestAnimationFrame(report)}
  function open(thumb){opened=thumb;thumb.firstElementChild.click();changed()}
  function endDrag(){if(drag&&drag.img)drag.img.style.transform='';drag=null}
  document.addEventListener('pointerdown',function(e){
    if(!stage()){opened=thumbOf(e.target);return}
    var other=drag;endDrag();
    var now=!other&&e.isPrimary&&shown();
    if(!now||now.set.length<2||!now.stage.contains(e.target))return;
    var img=now.stage.querySelector('img'),r=img&&img.getBoundingClientRect(),s=now.stage.getBoundingClientRect();
    // Zoomed in, a drag pans.
    if(r&&(r.width>s.width+1||r.height>s.height+1))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,img:img,now:now,sideways:null};
  },{capture:true,passive:true});
  document.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(drag.sideways===null&&Math.hypot(dx,dy)>10)drag.sideways=Math.abs(dx)>Math.abs(dy);
    if(!drag.sideways||!drag.img)return;
    var to=drag.now.set[drag.now.index+(dx<0?1:-1)];
    drag.img.style.transform='translateX('+(to?dx:dx*0.3)+'px)';
  },{capture:true,passive:true});
  document.addEventListener('pointerup',function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var dx=e.clientX-drag.x,to=drag.sideways&&Math.abs(dx)>=56&&drag.now.set[drag.now.index+(dx<0?1:-1)];
    endDrag();
    if(to&&to.isConnected)open(to);
  },{capture:true,passive:true});
  document.addEventListener('pointercancel',endDrag,{capture:true,passive:true});
  new MutationObserver(changed).observe(document.body,{childList:true,subtree:true});
  window.__orcaAttachments={remove:function(index,count){
    var now=shown();
    // What the owner confirmed must still be what is on show.
    if(!now||now.index!==index||now.set.length!==count)return;
    var gone=opened,next=now.set[index+1]||now.set[index-1];
    if(next)open(next);
    else{var close=now.stage.closest('[aria-modal="true"]').querySelector(BUTTON);if(close)close.click()}
    gone.lastElementChild.click();
    changed();
  }};
  })();
""".trimIndent()

/** Takes the shown composer image off the message; does nothing if another is on show by now. */
internal fun mobileWebShellRemoveAttachmentScript(index: Int, count: Int): String =
  "window.__orcaAttachments&&window.__orcaAttachments.remove($index,$count)"
