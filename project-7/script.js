// ===== 설정값 =====

// 알파벳별 음 매핑 (C장조 안의 서로 다른 26개 음)
// 자주 쓰는 글자는 가운데 음, 드문 글자는 낮은 음·높은 음
const NOTE_MAP = {
  a: 'C5', e: 'E4', i: 'G4', o: 'E5', u: 'G5',
  t: 'A4', n: 'D5', s: 'C4', h: 'F4', r: 'B4',
  d: 'D4', l: 'A5', c: 'F5', m: 'B5',
  v: 'C3', b: 'D3', g: 'E3', p: 'F3', w: 'G3', f: 'A3', y: 'B3',
  k: 'C6', j: 'D6', x: 'E6', q: 'F6', z: 'G6'
};

// 음색과 음량
const VOLUME = 0.2;       // 전체 음량 (0 ~ 1)
const NOTE_LENGTH = 1.6;  // 소리가 잦아드는 시간(초)

// 전체 재생 속도 (초)
const LETTER_TIME = 0.25;  // 알파벳 한 글자
const SHORT_REST = 0.18;   // 띄어쓰기, 문장부호
const LONG_REST = 0.6;     // 줄바꿈
const PUNCTUATION = '.,!?;:\'"-()';

// 다이어리가 열리기 전 기다리는 시간(밀리초). 여는 속도는 style.css의 --open-duration
const OPEN_DELAY = 500;


// ===== HTML 요소 =====
const diary = document.getElementById('diary');
const cover = document.getElementById('cover');
const paperStack = document.getElementById('paper-stack');
const diaryText = document.getElementById('diary-text');
const playButton = document.getElementById('play-button');


// ===== 1. 다이어리 열기 =====
function openDiary() {
  diary.classList.add('is-open');
}

function enableWriting() {
  paperStack.inert = false;
}

// 표지 회전이 끝나면 글쓰기 가능
cover.addEventListener('transitionend', function (event) {
  if (event.target === cover) {
    enableWriting();
  }
});

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion) {
  openDiary();
  enableWriting();
} else {
  setTimeout(openDiary, OPEN_DELAY);
}


// ===== 2. 소리 만들기 =====
let audioContext = null;
let output = null;  // 모든 음이 지나가는 볼륨 노드

// 브라우저는 사용자가 클릭하거나 키를 눌러야 소리를 허용
function startAudio() {
  if (audioContext === null) {
    audioContext = new AudioContext();
    connectOutput();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
}

function connectOutput() {
  output = audioContext.createGain();
  output.gain.value = VOLUME;
  output.connect(audioContext.destination);
}

document.addEventListener('pointerdown', startAudio);
document.addEventListener('keydown', startAudio);

// 'E4' 같은 음 이름 → 주파수(Hz)
function noteToFrequency(note) {
  const steps = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const octave = Number(note[1]);
  const number = (octave + 1) * 12 + steps[note[0]];
  return 440 * Math.pow(2, (number - 69) / 12);
}

// 오르골 같은 소리: 기본음 + 한 옥타브 위 음을 함께 울림
function playTone(frequency) {
  const now = audioContext.currentTime;
  const layers = [
    { multiply: 1, volume: 0.6 },
    { multiply: 2, volume: 0.15 }
  ];

  for (const layer of layers) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency * layer.multiply;

    // 빠르게 울리고 → 천천히 잦아들기
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(layer.volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + NOTE_LENGTH);

    oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(now);
    oscillator.stop(now + NOTE_LENGTH);
  }
}

// A~Z면 음을 내고, 아니면 아무것도 안 함 (대문자·소문자 같은 음)
function playLetter(character) {
  const note = NOTE_MAP[character.toLowerCase()];
  if (note) {
    startAudio();
    playTone(noteToFrequency(note));
  }
}

// 울리고 있는 소리를 모두 끄기: 출력 볼륨을 0으로 줄이고 새 출력으로 교체
function stopAllSounds() {
  if (output === null) return;
  output.gain.setTargetAtTime(0, audioContext.currentTime, 0.01);
  connectOutput();
}


// ===== 3. 타이핑하면서 소리 내기 =====
// input 이벤트는 글자가 실제로 입력될 때만 발생
// inputType이 'insertText'일 때만 소리 → 붙여넣기, Enter, 지우기, 한글 조합은 소리 없음
diaryText.addEventListener('input', function (event) {
  if (isPlaying) {
    stopPlayback();  // 재생 중에 글을 고치면 멈춤
  }

  if (event.inputType === 'insertText' && event.data && !event.isComposing) {
    playLetter(event.data.slice(-1));  // 한 번에 여러 글자가 와도 마지막 한 글자만
  }
});


// ===== 4. 전체 재생 =====
let isPlaying = false;
let timer = null;
let playText = '';
let playIndex = 0;

function hasLetters(text) {
  for (const character of text) {
    if (NOTE_MAP[character.toLowerCase()]) {
      return true;
    }
  }
  return false;
}

function startPlayback() {
  if (!hasLetters(diaryText.value)) {
    return;  // 알파벳이 없으면 재생하지 않음
  }

  startAudio();
  playText = diaryText.value;
  playIndex = 0;
  isPlaying = true;
  updateButton();
  playNextCharacter();
}

// 한 글자를 처리하고, 정해진 시간 뒤에 다음 글자로
function playNextCharacter() {
  if (!isPlaying) return;

  if (playIndex >= playText.length) {
    isPlaying = false;  // 끝까지 재생함
    updateButton();
    return;
  }

  const character = playText[playIndex];
  playIndex = playIndex + 1;

  let waitTime = 0;  // 한글, 숫자 등은 기다리지 않고 건너뜀

  if (NOTE_MAP[character.toLowerCase()]) {
    playLetter(character);
    waitTime = LETTER_TIME;
  } else if (character === '\n') {
    waitTime = LONG_REST;
  } else if (character === ' ' || PUNCTUATION.includes(character)) {
    waitTime = SHORT_REST;
  }

  timer = setTimeout(playNextCharacter, waitTime * 1000);
}

function stopPlayback() {
  clearTimeout(timer);  // 예약된 다음 음 취소
  isPlaying = false;
  stopAllSounds();
  updateButton();
}

function updateButton() {
  if (isPlaying) {
    playButton.textContent = '■ Stop';
    playButton.classList.add('is-playing');
  } else {
    playButton.textContent = '▶ Play';
    playButton.classList.remove('is-playing');
  }
}

playButton.addEventListener('click', function () {
  if (isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
});
