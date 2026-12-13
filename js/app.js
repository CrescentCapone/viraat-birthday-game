const $ = id => document.getElementById(id);
const screens = ["title-screen","wishes-screen","story-screen","quiz-screen","result-screen"];
const ASSET = "assets/";
let bank=[], wishes=[], story=[], wishesPageIndex=0;
let sceneIndex=0, dialogueIndex=0, dialogueQueue=[], postChallengeAction=null, questionIndex=0, activeSongs=[], currentSong=null;
let timerId=null, timerRemaining=20, questionMode="artist", questionResolved=false, secondChanceArmed=false;
let questionToken=0, questionTransitionId=null, timerDeadline=0;
let correctSongIds=new Set(), skillBindings={}, skillUsedThisAttempt=new Set(), retryLockedSkills=new Set(), challengeAttempt=0;
let bonusMode=false, mainComplete=false, audioStopAt=0;
let concertVisited=false, currentBgmPath="", preloadedAudio=new Map(), countdownId=null;

function showScreen(id){ screens.forEach(s=>$(s).classList.toggle("active",s===id)); }
function shuffle(list){ const a=[...list]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function stopTimer(){
 if(timerId!==null){clearInterval(timerId);timerId=null;}
 timerDeadline=0;
}
function stopAudio(){
 const a=$("quiz-audio");
 a.pause();
 a.onloadedmetadata=null;a.oncanplay=null;a.onseeked=null;a.ontimeupdate=null;a.onerror=null;
 const startButton=$("audio-start-button");
 if(startButton)startButton.remove();
 a.removeAttribute("src");
 a.load();
}
function startQuestionTimer(token){
 stopTimer();
 const duration=bonusMode?10:20;
 timerDeadline=Date.now()+duration*1000;
 timerId=setInterval(()=>{
  if(token!==questionToken||questionResolved){stopTimer();return;}
  const left=Math.max(0,Math.ceil((timerDeadline-Date.now())/1000));
  timerRemaining=left;
  $("quiz-timer").textContent=left;
  if(left<=0)resolveQuestion(false,"Time's up!");
 },200);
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
 preloadVisualAssets();
 const bgm=$("scene-bgm");bgm.volume=0.28;
}
function preloadVisualAssets(){
 const paths=new Set();
 Object.values(bgFiles).forEach(p=>paths.add(p));
 story.forEach(scene=>{paths.add(scene.background);paths.add(scene.character);});
 ["Barrycade","Clanker","Dhruvik_Normal","Dhruvik_Panicked","M1KAS_YUR1","MitsukiHimeka","Mr_Libra","R-unknown","TsukimiEiko","pigdestroyer","unfeigned-n","viraat_pirate"].forEach(n=>paths.add(`assets/Characters/${n}.webp`));
 paths.forEach(src=>{const img=new Image();img.decoding="async";img.src=src;});
}
function stopBgm(){
 const bgm=$("scene-bgm");bgm.pause();bgm.removeAttribute("src");bgm.load();currentBgmPath="";
}
function playBgm(path){
 if(!path)return;
 const bgm=$("scene-bgm");
 if(currentBgmPath===path&&!bgm.paused)return;
 currentBgmPath=path;bgm.pause();bgm.src=path;bgm.loop=true;bgm.load();
 const p=bgm.play();if(p&&p.catch)p.catch(()=>{currentBgmPath="";});
}
function playConcertTrack(){
 stopBgm();
 const bgm=$("scene-bgm");bgm.loop=false;bgm.src="assets/BonusChallenge/Song35.m4a";bgm.currentTime=0;currentBgmPath="concert-song35";bgm.load();
 bgm.onloadedmetadata=()=>{try{bgm.currentTime=0;}catch(e){}};
 const p=bgm.play();if(p&&p.catch)p.catch(()=>{});
}
function setSceneBgm(scene){if(scene&&scene.bgm)playBgm(scene.bgm);else stopBgm();}
function preloadAudio(src){
 if(!src||preloadedAudio.has(src))return;
 const a=new Audio();a.preload="auto";a.src=src;preloadedAudio.set(src,a);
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
 stopTimer();stopAudio();stopBgm();if(countdownId!==null){clearInterval(countdownId);countdownId=null;} $("challenge-countdown").hidden=true;concertVisited=false;
 if(questionTransitionId!==null){clearTimeout(questionTransitionId);questionTransitionId=null;}
 questionToken++;sceneIndex=0;dialogueIndex=0;dialogueQueue=[];postChallengeAction=null;questionIndex=0;correctSongIds=new Set();
 skillBindings={};skillUsedThisAttempt=new Set();retryLockedSkills=new Set();challengeAttempt=0;bonusMode=false;mainComplete=false;
 $("dialogue-next").hidden=false;$("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 $("quiz-screen").style.backgroundImage="";$("quiz-character").hidden=true;$("epilogue-actions").innerHTML="";
 startScene();
}
$("play-button").onclick=resetGame;
$("replay-game").onclick=resetGame;

function startScene(){
 const scene=story[sceneIndex];dialogueIndex=0;dialogueQueue=[...(scene.lines||[])];postChallengeAction=null;skillUsedThisAttempt=new Set();setSceneBgm(scene);$("epilogue-actions").innerHTML="";
 $("scene-label").textContent=`SCENE ${sceneIndex+1} · ${scene.id}`;
 $("stage").style.backgroundImage=`url("${scene.background}")`;
 $("stage").innerHTML=`<img class="character" src="${scene.character}" alt="${scene.id}">`;
 $("dialogue-next").hidden=false;$("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 showScreen("story-screen");showDialogue();
}
function showDialogue(){
 if(dialogueIndex>=dialogueQueue.length){
  if(postChallengeAction==="retry"){postChallengeAction=null;startScene();return;}
  if(postChallengeAction==="next"){
   postChallengeAction=null;
   if(sceneIndex<story.length-1){sceneIndex++;startScene();}
   else offerBonus();
   return;
  }
  if(postChallengeAction==="epilogue"){postChallengeAction=null;showEpilogueActions();return;}
  startChallenge();return;
 }
 const entry=dialogueQueue[dialogueIndex];
 const choiceArea=$("dialogue-options");
 choiceArea.innerHTML="";
 if(entry&&typeof entry==="object"&&!Array.isArray(entry)&&entry.type==="choice"){
  if(concertVisited)playBgm("assets/BGM/HethereauBGM.m4a");
  $("speaker").textContent=entry.speaker||"Choice";
  $("dialogue-text").textContent=entry.prompt;
  const choiceSprite=$("stage").querySelector(".character");if(choiceSprite)choiceSprite.hidden=true;
  $("dialogue-next").hidden=true;
  entry.options.filter(option=>!(concertVisited&&option.id==="yorushika")).forEach(option=>{
   const b=document.createElement("button");b.className="choice-button";b.textContent=option.label;
   b.onclick=()=>{
    if(option.id==="yorushika"){
     concertVisited=true;
     const insert=[...(option.lines||[])];
     dialogueQueue.splice(dialogueIndex+1,0,...insert,entry);
    }else{
     if(currentBgmPath==="concert-song35")playBgm("assets/BGM/HethereauBGM.m4a");
     const insert=[...(option.lines||[])];
     dialogueQueue.splice(dialogueIndex+1,0,...insert);
    }
    dialogueIndex++;
    $("dialogue-next").hidden=false;
    showDialogue();
   };
   choiceArea.append(b);
  });
  return;
 }
 $("dialogue-next").hidden=false;
 const speaker=entry[0],line=entry[1];
 if(speaker==="Narration"&&sceneIndex===2&&line.includes("familiar sound coming from nearby")&&!concertVisited)playConcertTrack();
 $("speaker").textContent=speaker;$("dialogue-text").textContent=line.replace(/^\*(.*)\*$/,"$1");
 $("dialogue-text").classList.toggle("mr-libra-line",speaker==="Mr_Libra");
 $("dialogue-text").classList.toggle("narration-line",speaker==="Narration");
 const spriteMap={"viraat_pirate":"viraat_pirate","Mr_Libra":"Mr_Libra","Barrycade":"Barrycade","MitsukiHimeka":"MitsukiHimeka","R-unknown":"R-unknown","Tsukimi Eiko":"TsukimiEiko","Clanker":"Clanker","pigdestroyer":"pigdestroyer","Dhruvik":"Dhruvik_Normal","unfeigned-n":"unfeigned-n","M1KAS_YUR1":"M1KAS_YUR1"};
 const stageCharacter=$("stage").querySelector(".character");
 if(stageCharacter){
  stageCharacter.hidden=speaker==="Narration";
  if(spriteMap[speaker])stageCharacter.src=`assets/Characters/${spriteMap[speaker]}.webp`;
  if(speaker==="Dhruvik"&&/EEK|IMPOSSIBLE/i.test(line))stageCharacter.src="assets/Characters/Dhruvik_Panicked.webp";
 }
 if(speaker==="Narration")$("dialogue-text").classList.remove("mr-libra-line");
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
function beginChallengeCountdown(){
 if(countdownId!==null){clearInterval(countdownId);countdownId=null;}
 const overlay=$("challenge-countdown");
 overlay.hidden=false;
 let remaining=3;
 overlay.textContent=String(remaining);
 $("quiz-progress").textContent="Get ready";
 $("quiz-timer").textContent=String(remaining);
 countdownId=setInterval(()=>{
  remaining--;
  if(remaining<=0){
   clearInterval(countdownId);countdownId=null;
   overlay.hidden=true;
   loadQuestion();
  }else{
   overlay.textContent=String(remaining);
   $("quiz-timer").textContent=String(remaining);
  }
 },1000);
}
function startChallenge(){
 stopBgm();
 activeSongs=songsForScene();questionIndex=0;challengeAttempt++;
 skillUsedThisAttempt=new Set();
 if(activeSongs[0])preloadAudio(activeSongs[0].audio);
 if(activeSongs[1])preloadAudio(activeSongs[1].audio);
 showScreen("quiz-screen");beginChallengeCountdown();
}
function skillKey(skill,song){return `${skillScope()}:${skill}:${song.id}`;}
function skillWasBound(skill,song){return Object.prototype.hasOwnProperty.call(skillBindings,skillKey(skill,song));}
function skillUsedNow(skill,song){return skillUsedThisAttempt.has(skillKey(skill,song));}
function skillCount(skill){return Object.keys(skillBindings).filter(k=>k.startsWith(`${skillScope()}:${skill}:`)).length;}
function skillIsLockedToPreviousSongs(skill){return retryLockedSkills.has(`${skillScope()}:${skill}`);}
function renderSkills(){
 const area=$("skills");area.innerHTML="";
 const skills=[
  {id:"libra",label:"Mr_Libra · How did he know?",unlock:0,limit:3},
  {id:"barry",label:"Barrycade · Master Procrastinator",unlock:2,limit:3},
  {id:"unfeigned",label:"unfeigned-n · Nah, I'd win",unlock:4,limit:3}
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
 if(!skillWasBound(id,currentSong)&&skillCount(id)>=3)return;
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
  const item=document.createElement("p");item.className="skill-notice";item.textContent=notice;
  $("skill-log").append(item);
 }
}
function loadQuestion(){
 if(countdownId!==null){clearInterval(countdownId);countdownId=null;} $("challenge-countdown").hidden=true;
 questionToken++;
 const token=questionToken;
 stopTimer();stopAudio();
 if(questionTransitionId!==null){clearTimeout(questionTransitionId);questionTransitionId=null;}
 if(questionIndex>=activeSongs.length){finishChallenge();return;}
 currentSong=activeSongs[questionIndex];questionResolved=false;secondChanceArmed=false;
 questionMode=Math.random()<0.5?"artist":"title";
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
 quizScreen.style.backgroundImage=`linear-gradient(90deg,rgba(8,17,55,.30),rgba(8,17,55,.64)),url("${backgroundPath}")`;
 quizScreen.classList.toggle("bonus-challenge",bonusMode);
 if(quizCharacter){
  quizCharacter.src=characterPath;quizCharacter.alt=bonusMode?"M1KAS_YUR1":activeScene.id;quizCharacter.hidden=false;
 }
 renderSkills();
 timerRemaining=bonusMode?10:20;
 $("quiz-timer").textContent=timerRemaining;
 const upcoming=activeSongs[questionIndex+1];if(upcoming)preloadAudio(upcoming.audio);
 startQuestionTimer(token);
 playCurrentClip(token);
}
function playCurrentClip(token){
 const audio=$("quiz-audio"),song=currentSong;
 const startAt=Math.max(0,Number(song.clip_start_seconds)||0);
 const endAt=Math.max(startAt,Number(song.clip_end_seconds)||0);
 let seekHandled=false, playbackRequested=false;
 audio.pause();
 audio.removeAttribute("src");
 audio.load();
 $("audio-status").textContent="Loading audio…";
 const addManualStart=()=>{
  if(token!==questionToken||questionResolved||$("audio-start-button"))return;
  $("audio-status").textContent="Tap to start audio";
  const b=document.createElement("button");b.id="audio-start-button";b.type="button";b.textContent="▶ Start audio";
  b.onclick=()=>{b.disabled=true;requestPlayback();};
  $("audio-controls").append(b);
 };
 const requestPlayback=()=>{
  if(playbackRequested||token!==questionToken||questionResolved||currentSong!==song)return;
  playbackRequested=true;
  const result=audio.play();
  if(result&&typeof result.then==="function"){
   result.then(()=>{
    if(token===questionToken&&!questionResolved){
     $("audio-status").textContent="Playing clip";
     const b=$("audio-start-button");if(b)b.remove();
    }
   }).catch(()=>{
    playbackRequested=false;addManualStart();
   });
  }
 };
 const seekThenPlay=()=>{
  if(seekHandled||token!==questionToken||questionResolved)return;
  seekHandled=true;
  if(startAt<=0.05){requestPlayback();return;}
  const onSeeked=()=>{
   audio.removeEventListener("seeked",onSeeked);
   if(token===questionToken&&!questionResolved)requestPlayback();
  };
  audio.addEventListener("seeked",onSeeked,{once:true});
  try{
   audio.currentTime=startAt;
   if(Math.abs(audio.currentTime-startAt)<0.05)requestPlayback();
  }catch(e){
   audio.removeEventListener("seeked",onSeeked);
   $("audio-status").textContent="Preparing clip…";
   setTimeout(()=>{
    if(token!==questionToken||questionResolved)return;
    try{audio.currentTime=startAt;requestPlayback();}catch(_){addManualStart();}
   },250);
  }
 };
 audio.onloadedmetadata=seekThenPlay;
 audio.oncanplay=()=>{if(audio.readyState>=2&&!seekHandled)seekThenPlay();};
 audio.ontimeupdate=()=>{
  if(token!==questionToken||questionResolved)return;
  if(endAt>0&&audio.currentTime>=endAt){
   audio.pause();$("audio-status").textContent="Clip finished";
  }
 };
 audio.onerror=()=>{if(token===questionToken){$("audio-status").textContent="Audio failed to load";addManualStart();}};
 audio.src=song.audio;
 audio.load();
}

function selectOption(value,button){
 if(questionResolved)return;
 const correct=questionMode==="artist"?currentSong.artist_credit:currentSong.title;
 if(value===correct){resolveQuestion(true,"Correct!");return;}
 if(secondChanceArmed){
  secondChanceArmed=false;button.disabled=true;button.classList.add("wrong");
  $("quiz-feedback").textContent="Incorrect — your second chance is used; choose another option.";
  $("quiz-feedback").className="feedback-incorrect";
  // User can still pick among remaining options until time expires.
  return;
 }
 resolveQuestion(false,"Incorrect.");
}
function resolveQuestion(correct,message){
 if(questionResolved)return;questionResolved=true;stopTimer();stopAudio();
 if(correct)correctSongIds.add(currentSong.id);
 $("quiz-feedback").textContent=message;
 $("quiz-feedback").className=correct?"feedback-correct":"feedback-incorrect";
 [...$("options").querySelectorAll("button")].forEach(b=>b.disabled=true);
 if(questionTransitionId!==null)clearTimeout(questionTransitionId);
 const resolvedToken=questionToken;
 questionTransitionId=setTimeout(()=>{
  if(resolvedToken!==questionToken)return;
  questionTransitionId=null;
  questionIndex++;
  loadQuestion();
 },850);
}
function finishChallenge(){
 stopTimer();stopAudio();
 const scene=story[sceneIndex],sceneSongs=activeSongs;
 const score=sceneSongs.filter(s=>correctSongIds.has(s.id)).length;
 if(bonusMode){showResults();return;}
 setSceneBgm(scene);
 if(score<scene.pass_required){
  ["libra","barry","unfeigned"].forEach(skill=>{if(skillCount(skill)>0)retryLockedSkills.add(`${skillScope()}:${skill}`);});
  dialogueQueue=[...(scene.fail||[[scene.id,`You got ${score}/5. Try again.`]])];
  dialogueIndex=0;postChallengeAction="retry";
  $("speaker").textContent="";$("dialogue-next").textContent="Restart scene";$("dialogue-next").onclick=advanceDialogue;
  showScreen("story-screen");showDialogue();return;
 }
 dialogueQueue=[...(scene.success||[])];dialogueIndex=0;postChallengeAction="next";
 $("dialogue-next").hidden=false;$("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 showScreen("story-screen");showDialogue();
}
function offerBonus(){
 const epilogue=[
  ["Narration","The group follows the familiar directions and eventually reaches a mysterious location."],
  ["Narration","*Waiting for them is M1KAS_YUR1.*"],
  ["Mr_Libra","I knew it! Unc was the Game Master all along!"],
  ["M1KAS_YUR1","Who? I'm the Yuriministrator of YUR1FIELD® INDUSTRIES."],
  ["Barrycade","Alright, alright."],
  ["M1KAS_YUR1","Congratulations on making it this far!"],
  ["M1KAS_YUR1","And, most importantly..."],
  ["M1KAS_YUR1","HAPPY BIRTHDAY, VIRAAT_PIRATE! You can now leave this anomalous realm, or take on one final challenge: TEN MORE SONGS!"]
 ];
 showScreen("story-screen");
 $("scene-label").textContent="SCENE 6 · YUR1FIELD®";
 $("stage").style.backgroundImage="url('assets/Backgrounds/Scene5bg.png')";
 $("stage").innerHTML='<img class="character" src="assets/Characters/M1KAS_YUR1.webp" alt="M1KAS_YUR1">';
 playBgm("assets/BGM/FontaineBGM.m4a");
 dialogueQueue=epilogue;dialogueIndex=0;postChallengeAction="epilogue";
 $("dialogue-next").hidden=false;$("dialogue-next").textContent="Continue ▼";$("dialogue-next").onclick=advanceDialogue;
 $("epilogue-actions").innerHTML="";
 showDialogue();
}
function showEpilogueActions(){
 $("dialogue-next").hidden=true;
 const actions=$("epilogue-actions");actions.innerHTML="";
 const wishesButton=document.createElement("button");wishesButton.textContent="♡ View birthday wishes";wishesButton.onclick=()=>{wishesPageIndex=0;renderWishes();showScreen("wishes-screen");};actions.append(wishesButton);
 const bonusButton=document.createElement("button");bonusButton.textContent="Play bonus challenge";bonusButton.onclick=()=>{stopBgm();bonusMode=true;activeSongs=bank.filter(s=>s.challenge==="bonus");questionIndex=0;skillUsedThisAttempt=new Set();showScreen("quiz-screen");beginChallengeCountdown();};actions.append(bonusButton);
 const resultsButton=document.createElement("button");resultsButton.textContent="Exit realm and view results";resultsButton.onclick=showResults;actions.append(resultsButton);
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
