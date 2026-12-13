const $ = id => document.getElementById(id);
const screens = ["title-screen","wishes-screen","story-screen","quiz-screen","result-screen"];
const ASSET = "assets/";
let bank=[], wishes=[], story=[], wishesPageIndex=0;
let sceneIndex=0, dialogueIndex=0, questionIndex=0, activeSongs=[], currentSong=null;
let timerId=null, timerRemaining=20, questionMode="artist", questionResolved=false, secondChanceArmed=false;
let questionToken=0, questionTransitionId=null;
let correctSongIds=new Set(), skillBindings={}, skillUsedThisAttempt=new Set(), retryLockedSkills=new Set(), challengeAttempt=0;
let bonusMode=false, mainComplete=false, audioStopAt=0;

function showScreen(id){ screens.forEach(s=>$(s).classList.toggle("active",s===id)); }
function shuffle(list){ const a=[...list]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function stopTimer(){ if(timerId!==null){clearInterval(timerId);timerId=null;} }
function stopAudio(){
 const a=$("quiz-audio");
 a.pause();
 a.onloadedmetadata=null;a.oncanplay=null;a.onseeked=null;a.ontimeupdate=null;a.onerror=null;
 const fallback=$("audio-start-button");
 if(fallback)fallback.remove();
}
function startQuestionTimer(token){
 stopTimer();
 timerId=setInterval(()=>{
  if(token!==questionToken||questionResolved){stopTimer();return;}
  timerRemaining=Math.max(0,timerRemaining-1);
  $("quiz-timer").textContent=timerRemaining;
  if(timerRemaining===0)resolveQuestion(false,"Time's up!");
 },1000);
}
function mainScore(){return bank.filter(s=>s.challenge==="main"&&correctSongIds.has(s.id)).length;}
function bonusScore(){return bank.filter(s=>s.challenge==="bonus"&&correctSongIds.has(s.id)).length;}

const bgFiles={
 "title-screen":"assets/Illustrations/TitleCard.webp",
 "wishes-screen":"assets/Illustrations/BirthdayWishesBG.webp",
 "result-screen":"assets/Illustrations/Results_Endcard.webp"
};
Object.entries(bgFiles).forEach(([id,path])=>$(id).style.backgroundImage=`url("${path}")`);

async function init(){
 const [songData,wishData,storyData]=await Promise.all([
  fetch("data/songs.json").then(r=>{if(!r.ok)throw Error("songs.json not found");return r.json()}),
  fetch("data/wishes.json").then(r=>{if(!r.ok)throw Error("wishes.json not found");return r.json()}),
  fetch("data/story.json").then(r=>{if(!r.ok)throw Error("story.json not found");return r.json()})
 ]);
 bank=songData;wishes=wishData;story=storyData.scenes;renderWishes();
}
function renderWishes(){
 const grid=$("wishes-grid");grid.innerHTML="";
 if(wishes.length===0){const empty=document.createElement("article");empty.className="wish-card";empty.innerHTML="<h3>Birthday wishes are on their way!</h3><p>New messages from friends will appear here.</p>";grid.append(empty);$("wishes-page").textContent="No messages yet";$("wishes-prev").disabled=true;$("wishes-next").disabled=true;return;}
 const pages=Math.max(1,Math.ceil(wishes.length/4));const items=wishes.slice(wishesPageIndex*4,wishesPageIndex*4+4);
 items.forEach(w=>{const card=document.createElement("article");card.className="wish-card";const h=document.createElement("h3");h.textContent="Happy Birthday!";const p=document.createElement("p");p.textContent=w.message;const f=document.createElement("footer");f.textContent="from: "+w.from;card.append(h,p,f);grid.append(card);});
 $("wishes-page").textContent=`Page ${wishesPageIndex+1} of ${pages}`;$("wishes-prev").disabled=wishesPageIndex===0;$("wishes-next").disabled=wishesPageIndex>=pages-1;
}
$("wishes-button").onclick=()=>{wishesPageIndex=0;renderWishes();showScreen("wishes-screen")};
$("wishes-prev").onclick=()=>{wishesPageIndex=Math.max(0,wishesPageIndex-1);renderWishes()};
$("wishes-next").onclick=()=>{wishesPageIndex++;renderWishes()};
document.querySelectorAll("[data-screen]").forEach(b=>b.onclick=()=>showScreen(b.dataset.screen));

function resetGame(){
 stopTimer();stopAudio();
 if(questionTransitionId!==null){clearTimeout(questionTransitionId);questionTransitionId=null;}
 questionToken++;sceneIndex=0;dialogueIndex=0;questionIndex=0;correctSongIds=new Set();
 $("quiz-screen").style.backgroundImage="";$("quiz-screen").classList.remove("bonus-challenge","final-challenge");
 skillBindings={};skillUsedThisAttempt=new Set();retryLockedSkills=new Set();challengeAttempt=0;bonusMode=false;mainComplete=false;
 $("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 startScene();
}
$("play-button").onclick=resetGame;
$("replay-game").onclick=resetGame;

function startScene(){
 const scene=story[sceneIndex];dialogueIndex=0;skillUsedThisAttempt=new Set();
 $("scene-label").textContent=`SCENE ${sceneIndex+1} · ${scene.id}`;
 $("stage").style.backgroundImage=`url("${scene.background}")`;
 $("stage").innerHTML=`<img class="character" src="${scene.character}" alt="${scene.id}">`;
 $("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 showScreen("story-screen");showDialogue();
}
function showDialogue(){
 const lines=story[sceneIndex].lines;
 if(dialogueIndex>=lines.length){startChallenge();return;}
 $("speaker").textContent=lines[dialogueIndex][0];$("dialogue-text").textContent=lines[dialogueIndex][1];
}
function advanceDialogue(){dialogueIndex++;showDialogue();}
$("dialogue-next").onclick=advanceDialogue;

function songsForScene(){
 const sceneId=story[sceneIndex].id;
 const ownerAliases={"TsukimiEiko":"Tsukimi Eiko"};
 const owner=ownerAliases[sceneId]||sceneId;
 return bank.filter(s=>s.challenge==="main"&&s.submitted_by===owner);
}
function skillScope(){return bonusMode?"bonus":`scene-${sceneIndex}`;}
function startChallenge(){
 activeSongs=songsForScene();questionIndex=0;challengeAttempt++;
 skillUsedThisAttempt=new Set();
 showScreen("quiz-screen");loadQuestion();
}
function skillKey(skill,song){return `${skillScope()}:${skill}:${song.id}`;}
function skillWasBound(skill,song){return Object.prototype.hasOwnProperty.call(skillBindings,skillKey(skill,song));}
function skillUsedNow(skill,song){return skillUsedThisAttempt.has(skillKey(skill,song));}
function skillCount(skill){return Object.keys(skillBindings).filter(k=>k.startsWith(`${skillScope()}:${skill}:`)).length;}
function skillIsLockedToPreviousSongs(skill){return retryLockedSkills.has(`${skillScope()}:${skill}`);}
function renderSkills(){
 const area=$("skills");area.innerHTML="";
 const skills=[
  {id:"libra",label:"Mr_Libra · How did he know?",unlock:0,limit:2},
  {id:"barry",label:"Barrycade · Master Procrastinator",unlock:2,limit:2},
  {id:"unfeigned",label:"unfeigned-n · Nah, I'd win",unlock:4,limit:2}
 ];
 skills.filter(x=>bonusMode||sceneIndex>=x.unlock).forEach(sk=>{
  const usedNow=skillUsedNow(sk.id,currentSong);
  const locked=skillIsLockedToPreviousSongs(sk.id)&&!skillWasBound(sk.id,currentSong);
  const exhausted=skillCount(sk.id)>=sk.limit&&!skillWasBound(sk.id);
  const b=document.createElement("button");b.textContent=`${sk.label} · ${usedNow?"used this try":locked?"locked to previously used song":exhausted?"spent":`${Math.max(0,sk.limit-skillCount(sk.id))} uses`}`;
  b.disabled=usedNow||locked||exhausted;b.classList.toggle("used",b.disabled);
  b.onclick=()=>activateSkill(sk.id,b);area.append(b);
 });
}
function activateSkill(id,button){
 const key=skillKey(id,currentSong);
 if(questionResolved||skillUsedNow(id,currentSong))return;
 if(skillIsLockedToPreviousSongs(id)&&!skillWasBound(id,currentSong))return;
 if(!skillWasBound(id,currentSong)&&skillCount(id)>=2)return;
 skillBindings[key]={used:true};skillUsedThisAttempt.add(key);
 button.disabled=true;button.classList.add("used");
 let notice="";
 if(id==="libra"){
  notice=questionMode==="artist"?`Mr_Libra — Hint: the song title is “${currentSong.title}”.`:`Mr_Libra — Hint: the credited artist is ${currentSong.artist_credit}.`;
 }else if(id==="barry"){
  const correct=questionMode==="artist"?currentSong.artist_credit:currentSong.title;
  const wrong=[...$("options").querySelectorAll("button")].filter(b=>b.dataset.answer!==correct);
  if(wrong.length){const remove=wrong[Math.floor(Math.random()*wrong.length)];remove.remove();}
  notice="Barrycade — One incorrect option has been removed.";
 }else if(id==="unfeigned"){
  secondChanceArmed=true;notice="unfeigned-n — Nah, I'd win activated. If your first choice is wrong, you may choose once more.";
 }
 if(notice){
  const item=document.createElement("p");item.className="skill-notice";item.textContent=notice;$("skill-log").append(item);
 }
}
function loadQuestion(){
 questionToken++;
 const token=questionToken;
 stopTimer();stopAudio();
 if(questionTransitionId!==null){clearTimeout(questionTransitionId);questionTransitionId=null;}
 if(questionIndex>=activeSongs.length){finishChallenge();return;}
 currentSong=activeSongs[questionIndex];questionResolved=false;secondChanceArmed=false;
 questionMode=Math.random()<0.5?"artist":"title";
 const answer=questionMode==="artist"?currentSong.artist_credit:currentSong.title;
 const pool=questionMode==="artist"?currentSong.artist_options_pool:currentSong.title_options_pool;
 $("quiz-challenge").textContent=bonusMode?"BONUS CHALLENGE":`CHALLENGE ${sceneIndex+1} · ${story[sceneIndex].id}`;
 $("quiz-progress").textContent=`Question ${questionIndex+1} / ${activeSongs.length}`;
 $("quiz-timer").textContent=bonusMode?"10":"20";
 $("question-text").textContent=questionMode==="artist"?"Who is the artist involved?":"What is the title of this song?";
 $("quiz-feedback").textContent="";
 $("skill-log").innerHTML="";
 const options=$("options");options.innerHTML="";
 shuffle(pool).forEach(option=>{
  const b=document.createElement("button");b.textContent=option;b.dataset.answer=option;
  b.onclick=()=>selectOption(option,b);options.append(b);
 });
 const quizScreen=$("quiz-screen");
 const quizCharacter=$("quiz-character");
 const activeScene=story[sceneIndex];
 const characterPath=bonusMode?"assets/Characters/M1KAS_YUR1.webp":activeScene.character;
 const backgroundPath=bonusMode?"assets/Backgrounds/Scene5bg.png":activeScene.background;
 quizScreen.style.backgroundImage=`linear-gradient(90deg,rgba(8,17,55,.32),rgba(8,17,55,.72)),url("${backgroundPath}")`;
 quizScreen.classList.toggle("final-challenge",!bonusMode&&sceneIndex===story.length-1);
 quizScreen.classList.toggle("bonus-challenge",bonusMode);
 if(quizCharacter){quizCharacter.src=characterPath;quizCharacter.alt=bonusMode?"M1KAS_YUR1":activeScene.id;quizCharacter.hidden=false;}
 renderSkills();
 timerRemaining=bonusMode?10:20;
 $("quiz-timer").textContent=timerRemaining;
 startQuestionTimer(token);
 playCurrentClip(token);
}
function playCurrentClip(token){
 const audio=$("quiz-audio");
 const song=currentSong;
 const startAt=Math.max(0,Number(song.clip_start_seconds)||0);
 const endAt=Number(song.clip_end_seconds)||0;
 let started=false,seekRequested=false;
 audio.pause();audio.removeAttribute("src");audio.preload="auto";audio.src=song.audio;
 $("audio-status").textContent="Loading audio…";
 const showManualStart=()=>{
  if(token!==questionToken||questionResolved||$("audio-start-button"))return;
  $("audio-status").textContent="Audio needs a tap to start.";
  const button=document.createElement("button");button.id="audio-start-button";button.type="button";button.className="audio-start-button";button.textContent="▶ Start audio";
  button.onclick=()=>{button.disabled=true;beginPlayback();};
  $("audio-controls").append(button);
 };
 const beginPlayback=()=>{
  if(started||token!==questionToken||questionResolved||currentSong!==song)return;
  started=true;
  const playback=audio.play();
  if(playback&&typeof playback.then==="function")playback.then(()=>{
   if(token===questionToken&&!questionResolved){$("audio-status").textContent="Playing clip";const b=$("audio-start-button");if(b)b.remove();}
  }).catch(()=>{
   started=false;
   const existing=$("audio-start-button");
   if(existing){existing.disabled=false;$("audio-status").textContent="Tap Start audio to try again.";}
   else showManualStart();
  });
 };
 const seekAndPlay=()=>{
  if(seekRequested||token!==questionToken||questionResolved)return;
  seekRequested=true;
  if(startAt<=0.05){beginPlayback();return;}
  audio.onseeked=()=>{audio.onseeked=null;if(token===questionToken&&!questionResolved)beginPlayback();};
  try{
   audio.currentTime=startAt;
   if(Math.abs(audio.currentTime-startAt)<0.25){audio.onseeked=null;beginPlayback();}
  }catch(e){
   audio.onseeked=null;$("audio-status").textContent="Seeking to clip…";
   audio.addEventListener("canplay",()=>{if(token!==questionToken||questionResolved)return;try{audio.currentTime=startAt;}catch(_){}beginPlayback();},{once:true});
  }
 };
 audio.onloadedmetadata=seekAndPlay;
 audio.oncanplay=()=>{if(audio.readyState>=2&&!seekRequested)seekAndPlay();};
 audio.ontimeupdate=()=>{if(token!==questionToken||questionResolved)return;if(endAt>0&&audio.currentTime>=endAt){audio.pause();$("audio-status").textContent="Clip finished";}};
 audio.onerror=()=>{if(token===questionToken){$("audio-status").textContent="Audio could not load — check the file path.";showManualStart();}};
 audio.load();
}

function selectOption(value,button){
 if(questionResolved)return;
 const correct=questionMode==="artist"?currentSong.artist_credit:currentSong.title;
 if(value===correct){resolveQuestion(true,"Correct!");return;}
 if(secondChanceArmed){
  secondChanceArmed=false;button.disabled=true;button.classList.add("wrong");
  $("quiz-feedback").textContent="That choice was incorrect. Your second chance has been used; choose again.";
  // User can still pick among remaining options until time expires.
  return;
 }
 resolveQuestion(false,"Incorrect.");
}
function resolveQuestion(correct,message){
 if(questionResolved)return;questionResolved=true;stopTimer();stopAudio();
 if(correct)correctSongIds.add(currentSong.id);
 $("quiz-feedback").textContent=message;
 [...$("options").querySelectorAll("button")].forEach(b=>b.disabled=true);
 if(questionTransitionId!==null)clearTimeout(questionTransitionId);
 questionTransitionId=setTimeout(()=>{questionTransitionId=null;questionIndex++;loadQuestion();},700);
}
function finishChallenge(){
 stopTimer();stopAudio();
 const scene=story[sceneIndex],sceneSongs=activeSongs;
 const score=sceneSongs.filter(s=>correctSongIds.has(s.id)).length;
 if(bonusMode){showResults();return;}
 if(score<scene.pass_required){
  ["libra","barry","unfeigned"].forEach(skill=>{if(skillCount(skill)>0)retryLockedSkills.add(`${skillScope()}:${skill}`);});
  $("speaker").textContent="Challenge failed";$("dialogue-text").textContent=`You got ${score}/5. This scene will restart from the beginning. Your points for songs already answered correctly are retained.`;
  $("dialogue-next").textContent="Restart scene";$("dialogue-next").onclick=()=>startScene();showScreen("story-screen");return;
 }
 if(sceneIndex<story.length-1){sceneIndex++;startScene();return;}
 mainComplete=true;offerBonus();
}
function offerBonus(){
 showScreen("story-screen");$("scene-label").textContent="BONUS ROUND";
 $("stage").style.backgroundImage="url('assets/Backgrounds/Scene5bg.png')";
 $("stage").innerHTML='<img class="character bonus-host" src="assets/Characters/M1KAS_YUR1.webp" alt="M1KAS_YUR1">';
 $("speaker").textContent="A special invitation";
 $("dialogue-text").textContent="You've cleared all five challengers! Would you like to attempt the optional ten-song bonus challenge?";
 $("dialogue-next").textContent="Play bonus challenge";
 $("dialogue-next").onclick=()=>{bonusMode=true;activeSongs=bank.filter(s=>s.challenge==="bonus");questionIndex=0;skillUsedThisAttempt=new Set();showScreen("quiz-screen");loadQuestion();};
 const skip=document.createElement("button");skip.textContent="Skip bonus and view results";skip.className="secondary";skip.onclick=showResults;$("stage").append(skip);
}
function showResults(){
 stopTimer();stopAudio();
 const m=mainScore(),b=bonusScore(),total=m+b;
 const rank=total>=25?"S":total>=21?"A":total>=17?"B":total>=16?"C":"—";
 $("result-greeting").textContent="Congratulations, viraat_pirate!";
 $("main-score").textContent=`${m} / 25`;$("bonus-score").textContent=`${b} / 10`;$("total-score").textContent=`${total} / 35`;
 const medal=$("rank-medal");
 const styles={S:["#fff7c5","#d6a32b","#805416","#ffe69a"],A:["#f6eaff","#9853d6","#4a246f","#d7a5ff"],B:["#eaffee","#39aa6a","#17633d","#9af0bd"],C:["#f0ffe6","#79b94e","#356d26","#c8f5a1"]};
 const c=styles[rank]||styles.C;medal.style.background=`radial-gradient(circle at 32% 25%,${c[0]},${c[1]} 42%,${c[2]})`;medal.style.boxShadow=`0 0 22px ${c[3]},0 0 55px ${c[1]}88`;
 $("rank-letter").textContent=rank;$("rank-description").textContent=rank==="—"?"A score below 16 does not receive a rank.":`${rank} Rank`;
 showScreen("result-screen");
}
init().catch(err=>{console.error(err);alert("Game data could not load. Check that index.html, data/, css/ and js/ are in the repository root.");});
