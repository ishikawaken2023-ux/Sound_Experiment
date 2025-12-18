// ==========================
// 音声リスト・設定
// ==========================
// ★ 注意: 本実験では40ファイルですが、テスト用に2ファイルとして設定されています
const audioFiles = Array.from({ length: 2 }, (_, i) => `encourage/C${i + 1}.wav`);
const items = ["勇気度", "自信度", "やる気度", "共感度", "安心度", "励まし度", "理解度", "優しさ度", "親近度", "イライラ度", "威圧度"];
let order = shuffle([...audioFiles]), currentIndex = 0, results = [];
let participantInitial = "", participantAge = "", participantGender = "";
let repeatTimer = null, experimentStartTime = null, experimentEndTime = null;

// ▼▼▼ 修正モード用グローバル変数 ▼▼▼
let currentShuffledItems = [], isReviewMode = false;

// ▼▼▼ [修正] 時間計測用グローバル変数 ▼▼▼
let currentTimingData = {};     // 現在の音声の全タイミングデータ
let currentItemStartTime = null;  // 現在の項目の計測開始時間
let isFirstPlay = true;         // 音声の初回再生フラグ
let currentReviewItemName = null; // 現在レビュー中の項目名
let currentReviewPreValue = null; // 修正前の値を一時的に保持する変数

// ★ 追加: チェックボックスの状態管理用
let markedItems = new Set();      // チェックされた項目名リスト
let correctedItems = new Set();   // ★追加: 修正が完了した項目名リスト
// ▲▲▲ [修正] 時間計測用グローバル変数 ▲▲▲

// ハギンズピッチテスト関連の変数は削除しました

document.addEventListener("DOMContentLoaded", () => {
  const startBtn = document.getElementById("start-btn");
  const initialInput = document.getElementById("participant-initial");
  const ageInput = document.getElementById("participant-age");
  const maleBtn = document.getElementById("male-btn");
  const femaleBtn = document.getElementById("female-btn");

  // ▼▼▼ 修正モード用DOM (本実験) ▼▼▼
  const decisionButtons = document.getElementById("decision-buttons");
  const reviewBtn = document.getElementById("review-btn");
  const nextBtn = document.getElementById("next-btn");
  const reviewModeContainer = document.getElementById("review-mode-container");
  const itemSelectionArea = document.getElementById("item-selection-area");
  const reviewControls = document.getElementById("review-controls");
  const confirmReviewBtn = document.getElementById("confirm-review-btn");
  const backToSelectionBtn = document.getElementById("back-to-selection-btn");
  const finishReviewBtn = document.getElementById("finish-review-btn");
  // ▲▲▲ 修正モード用DOM (本実験) ▲▲▲

  // ▼▼▼ [修正] テスト画面用 修正モードDOM ▼▼▼
  const testDecisionButtons = document.getElementById("test-decision-buttons");
  const testReviewBtn = document.getElementById("test-review-btn");
  const testNextBtn = document.getElementById("test-next-btn"); // 「本実験を開始」ボタン
  const testReviewModeContainer = document.getElementById("test-review-mode-container");
  const testItemSelectionArea = document.getElementById("test-item-selection-area");
  const testReviewControls = document.getElementById("test-review-controls");
  const testConfirmReviewBtn = document.getElementById("test-confirm-review-btn");
  const testBackToSelectionBtn = document.getElementById("test-back-to-selection-btn");
  const testFinishReviewBtn = document.getElementById("test-finish-review-btn");
  // ▲▲▲ [修正] テスト画面用 修正モードDOM ▲▲▲

  const testAudio = document.getElementById("test-audio");
  testAudio.src = "test_audio/test1.wav";

  // === 性別選択 ===
  [maleBtn, femaleBtn].forEach(btn => {
    btn.addEventListener("click", () => {
      participantGender = btn.textContent;
      [maleBtn, femaleBtn].forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      validateInput();
    });
  });

  // === 入力検証 ===
  function validateInput() {
    const valid = initialInput.value.trim() && ageInput.value.trim() && participantGender;
    startBtn.disabled = !valid;
  }
  [initialInput, ageInput].forEach(i => i.addEventListener("input", validateInput));

  // === 開始ボタン ===
  startBtn.addEventListener("click", e => {
    e.preventDefault();
    participantInitial = initialInput.value.trim();
    participantAge = ageInput.value.trim();
    document.getElementById("instruction-screen").style.display = "none";
    
    // ★ 変更: クイズではなく音量チェックへ遷移
    startVolumeCheckPhase();
  });

  // === テスト音声フェーズ ===
  const testForm = document.getElementById("test-form");
  generateEvaluationForm(testForm, showDecisionButtons);

  currentTimingData = {};
  markedItems = new Set();
  currentShuffledItems.forEach(item => {
    currentTimingData[item] = { initial: null, reviews: [] };
  });

  // テスト終了 -> 本実験へ
  testNextBtn.addEventListener("click", () => {
    clearTimeout(repeatTimer);
    testAudio.pause();
    document.getElementById("test-screen").style.display = "none";
    document.getElementById("experiment-screen").style.display = "block";

    // ★ テスト画面の修正UIをリセット
    isReviewMode = false;
    testReviewModeContainer.style.display = "none";
    testDecisionButtons.style.display = "none";
    document.getElementById("test-form").classList.remove("review-mode");

    experimentStartTime = Date.now();
    startExperiment();
  });

  // === 終了処理 ===
  document.getElementById("end-btn").addEventListener("click", () => {
    experimentEndTime = Date.now();
    const elapsed = ((experimentEndTime - experimentStartTime) / 1000).toFixed(2);
    downloadCSV(elapsed);
    alert("ご協力ありがとうございました！ ブラウザを閉じて終了してください。");
  });

  // === 次へ (ID: next-btn) ===
  nextBtn.addEventListener("click", () => {
    const form = document.getElementById("evaluation-form");
    const data = {};
    items.forEach(i => data[i] = form.querySelector(checkedSelector(i))?.value ?? null);

    // ▼▼▼ [修正] タイム計測結果も一緒に保存 ▼▼▼
    results.push({
      audio: order[currentIndex],
      responses: data,
      timings: currentTimingData // 計測したタイミングデータを追加
    });

    if (++currentIndex >= order.length) {
      clearTimeout(repeatTimer);
      document.getElementById("experiment-screen").style.display = "none";
      document.getElementById("end-screen").style.display = "block";
    } else {
      loadAudio();
    }
  });

  // ▼▼▼ 修正モード関連のイベントリスナー (本実験) ▼▼▼
  reviewBtn.addEventListener("click", () => {
    startReviewMode(
      document.getElementById("evaluation-form"),
      decisionButtons,
      reviewModeContainer,
      itemSelectionArea,
      reviewControls,
      (itemName) => selectItemForReview(itemName,
        document.getElementById("evaluation-form"),
        itemSelectionArea,
        reviewControls,
        confirmReviewBtn,
        backToSelectionBtn,
        finishReviewBtn
      )
    );
  });

  confirmReviewBtn.addEventListener("click", () => {
    confirmReviewSelection(
      document.getElementById("evaluation-form"),
      confirmReviewBtn,
      backToSelectionBtn,
      finishReviewBtn
    );
  });

  backToSelectionBtn.addEventListener("click", () => {
    backToSelection(
      document.getElementById("evaluation-form"),
      reviewModeContainer,
      itemSelectionArea,
      reviewControls
    );
  });

  finishReviewBtn.addEventListener("click", () => {
    nextBtn.click(); // 「次の音声へ」と同じ処理
  });
  // ▲▲▲ 修正モード関連のイベントリスナー (本実験) ▲▲▲


  // ▼▼▼ 修正モード関連のイベントリスナー (テスト) ▼▼▼
  testReviewBtn.addEventListener("click", () => {
    startReviewMode(
      document.getElementById("test-form"),
      testDecisionButtons,
      testReviewModeContainer,
      testItemSelectionArea,
      testReviewControls,
      (itemName) => selectItemForReview(itemName,
        document.getElementById("test-form"),
        testItemSelectionArea,
        testReviewControls,
        testConfirmReviewBtn,
        testBackToSelectionBtn,
        testFinishReviewBtn
      )
    );
  });

  testConfirmReviewBtn.addEventListener("click", () => {
    confirmReviewSelection(
      document.getElementById("test-form"),
      testConfirmReviewBtn,
      testBackToSelectionBtn,
      testFinishReviewBtn
    );
  });

  testBackToSelectionBtn.addEventListener("click", () => {
    backToSelection(
      document.getElementById("test-form"),
      testReviewModeContainer,
      testItemSelectionArea,
      testReviewControls
    );
  });

  testFinishReviewBtn.addEventListener("click", () => {
    testNextBtn.click(); // 「本実験を開始」と同じ処理
  });
  // ▲▲▲ 修正モード関連のイベントリスナー (テスト) ▲▲▲

  // 1. 項目修正中のキャンセル
  document.getElementById("cancel-review-item-btn").addEventListener("click", () => {
    cancelReviewItem(
      document.getElementById("evaluation-form"),
      reviewModeContainer,
      itemSelectionArea,
      reviewControls
    );
  });

  // 2. 修正モード全体のキャンセル（グリッド画面で戻る）
const cancelModeBtn = document.getElementById("cancel-mode-btn"); // 取得
  if (cancelModeBtn) {
      cancelModeBtn.addEventListener("click", () => {
        exitReviewMode(
          document.getElementById("evaluation-form"),
          decisionButtons,
          reviewModeContainer
        );
      });
  }

  // ▼▼▼ キャンセルボタン関連のイベントリスナー (テスト) ▼▼▼
  // 1. 項目修正中のキャンセル
  document.getElementById("test-cancel-review-item-btn").addEventListener("click", () => {
    cancelReviewItem(
      document.getElementById("test-form"),
      testReviewModeContainer,
      testItemSelectionArea,
      testReviewControls
    );
  });

  // 2. 修正モード全体のキャンセル
  document.getElementById("test-cancel-mode-btn").addEventListener("click", () => {
    exitReviewMode(
      document.getElementById("test-form"),
      testDecisionButtons,
      testReviewModeContainer
    );
  });

}); // END of DOMContentLoaded

// ==========================
// 音量チェックフェーズ (★新規作成)
// ==========================
function startVolumeCheckPhase() {
  const volumeScreen = document.getElementById("volume-check-screen");
  volumeScreen.style.display = "block";

  const okBtn = document.getElementById("volume-check-ok-btn");
  
  // イベントリスナーの重複防止のためonclickプロパティを使用
  okBtn.onclick = () => {
    // 音声を停止
    const volAudio = document.getElementById("volume-check-audio");
    volAudio.pause();
    
    // 画面遷移
    volumeScreen.style.display = "none";
    startTestDemoPhase();
  };
}

// ==========================
// テスト音声デモへの遷移 (★クイズ判定関数を削除し、ここに統合)
// ==========================
function startTestDemoPhase() {
  const testScreen = document.getElementById("test-screen");
  testScreen.style.display = "block";

  const testAudio = document.getElementById("test-audio");
  isFirstPlay = true;

  // テストフォームをロック状態にする（再生完了後に解除される）
  const testForm = document.getElementById("test-form");
  testForm.querySelectorAll(".item-block").forEach(block => {
    block.classList.add("locked");
    block.querySelectorAll("input[type=radio]").forEach(r => r.disabled = true);
    block.querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = true);
  });

  // 再生開始
  playWithCooldown(testAudio);
}


// ▼▼▼ ここから 評価フォームと新関数 ▼▼▼

// ==========================
// ★ 評価完了ボタン表示 (修正)
// ==========================
function showDecisionButtons(formElement) {
  if (formElement.id === "evaluation-form") {
    document.getElementById("decision-buttons").style.display = "flex";
    isReviewMode = false;
  } else if (formElement.id === "test-form") {
    document.getElementById("test-decision-buttons").style.display = "flex";
    isReviewMode = false;
  }
}

// ==========================
// ★ 修正モード開始 (汎用化・マーク機能対応)
// ==========================
function startReviewMode(form, decisionButtons, reviewContainer, itemSelection, reviewControls, selectItemCallback) {
  isReviewMode = true;

  decisionButtons.style.display = "none";
  reviewContainer.style.display = "block";
  itemSelection.style.display = "grid";
  reviewControls.style.display = "none";

  // ★追加: モードキャンセルボタンを表示
  const cancelModeBtn = reviewContainer.querySelector(".cancel-mode-btn");
  if(cancelModeBtn) cancelModeBtn.style.display = "block";

  itemSelection.innerHTML = "";

  form.classList.add("review-mode");
  form.querySelectorAll(".item-block").forEach(block => {
    block.classList.remove("review-target");
    block.classList.remove("locked");
  });

  currentShuffledItems.forEach(item => {
    const btn = document.createElement("button");
    btn.textContent = item;
    btn.dataset.item = item;
    
    // ★ 修正: 修正済みなら緑、マークのみなら赤
    if (correctedItems.has(item)) {
      btn.classList.add("reviewed-item-btn");
      btn.textContent += " (修正済)";
    } else if (markedItems.has(item)) {
      btn.classList.add("marked-for-review-btn");
      btn.textContent += " (要修正)";
    }

    btn.addEventListener("click", () => selectItemCallback(item));
    itemSelection.appendChild(btn);
  });
}

// ==========================
// ★ 修正項目選択 (汎用化)
// ==========================
function selectItemForReview(itemName, form, itemSelection, reviewControls, confirmBtn, backBtn, finishBtn) {
  const blocks = Array.from(form.querySelectorAll(".item-block"));

  itemSelection.style.display = "none";

  // ★追加: 項目選択中は「モード自体のキャンセルボタン」を隠す
  const parentContainer = itemSelection.parentElement;
  const cancelModeBtn = parentContainer.querySelector(".cancel-mode-btn");
  if(cancelModeBtn) cancelModeBtn.style.display = "none";

  reviewControls.style.display = "flex";
  confirmBtn.style.display = "inline-block";
  confirmBtn.disabled = true;
  backBtn.style.display = "none";
  finishBtn.style.display = "none";

  const cancelItemBtn = reviewControls.querySelector(".cancel-btn");
  if(cancelItemBtn) cancelItemBtn.style.display = "inline-block";

  let targetBlock = null;

  blocks.forEach(block => {
    const inputName = block.querySelector("input[type=radio]")?.name;

    if (inputName === itemName) {
      targetBlock = block;
      block.classList.add("review-target");
      block.classList.remove("locked");

      block.querySelectorAll("input[type=radio]").forEach(r => {
        r.disabled = false;
        r.onchange = () => { confirmBtn.disabled = false; };
      });

    } else {
      block.classList.remove("review-target");
      block.querySelectorAll("input[type=radio]").forEach(r => {
        r.disabled = true;
        r.onchange = null;
      });
    }
  });

  const selector = checkedSelector(itemName);
  const checkedInput = form.querySelector(selector);
  currentReviewPreValue = checkedInput ? checkedInput.value : null;

  currentReviewItemName = itemName;
  currentItemStartTime = Date.now();

  if (targetBlock) {
    targetBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ==========================
// ★ 新関数：修正を確定 (汎用化)
// ==========================
function confirmReviewSelection(form, confirmBtn, backBtn, finishBtn) {
  confirmBtn.style.display = "none";

  const parentControls = confirmBtn.parentElement;
  const cancelItemBtn = parentControls.querySelector(".cancel-btn");
  if(cancelItemBtn) cancelItemBtn.style.display = "none";

  backBtn.style.display = "inline-block";
  finishBtn.style.display = "inline-block";

  // ★追加: 修正済みセットに追加
  if (currentReviewItemName) {
    correctedItems.add(currentReviewItemName);
  }

  if (currentReviewItemName && currentItemStartTime) {
    const duration = Date.now() - currentItemStartTime;

    if (currentTimingData[currentReviewItemName]) {
      currentTimingData[currentReviewItemName].reviews.push({
        pre_value: currentReviewPreValue,
        duration_ms: duration
      });
    }

    currentReviewItemName = null;
    currentItemStartTime = null;
    currentReviewPreValue = null;
  }

  form.classList.remove("review-mode");
  form.querySelectorAll(".item-block").forEach(block => {
    block.classList.remove("review-target");
    block.classList.add("locked");
    block.querySelectorAll("input[type=radio]").forEach(r => {
      r.disabled = false;
      r.onchange = null;
    });
  });
}

// ==========================
// ★ 修正: 項目選択に戻る（状態更新機能を追加）
// ==========================
function backToSelection(form, reviewContainer, itemSelection, reviewControls) {
  isReviewMode = true;

  // 1. フォームの状態をリセット
  form.classList.add("review-mode");
  form.querySelectorAll(".item-block").forEach(block => {
    block.classList.remove("review-target");
    block.classList.remove("locked");
  });

  // 2. 表示エリアの切り替え
  reviewContainer.style.display = "block";
  itemSelection.style.display = "grid";
  reviewControls.style.display = "none";

  // ★修正1: 「修正をやめて戻る」ボタンを再表示する
  const cancelModeBtn = reviewContainer.querySelector(".cancel-mode-btn");
  if (cancelModeBtn) cancelModeBtn.style.display = "block";

  // ★修正2: ボタンの色とテキストを最新の状態（修正済など）に更新する
  const buttons = itemSelection.querySelectorAll("button");
  buttons.forEach(btn => {
    const item = btn.dataset.item;
    
    // 一旦クラスとテキストを初期状態にリセット
    btn.classList.remove("reviewed-item-btn", "marked-for-review-btn");
    btn.textContent = item; 

    // 現在の状態に合わせてクラスとテキストを再付与
    if (correctedItems.has(item)) {
      btn.classList.add("reviewed-item-btn");
      btn.textContent += " (修正済)";
    } else if (markedItems.has(item)) {
      btn.classList.add("marked-for-review-btn");
      btn.textContent += " (要修正)";
    }
  });
}


// ==========================
// 評価フォーム生成 (★ 修正: タイマーリセットと自動スクロール機能の強化)
// ==========================
function generateEvaluationForm(formElement, onComplete) {
  formElement.innerHTML = "";

  const labelMap = [
    { label: "そうではない", value: 0 },
    { label: "ややそうである", value: 1 },
    { label: "そうである", value: 2 },
    { label: "かなりそうである", value: 3 },
    { label: "非常にそうである", value: 4 }
  ];

  // 項目順をシャッフル
  currentShuffledItems = shuffle([...items]);

  // ==== 各項目生成 ====
  currentShuffledItems.forEach((item) => {
    const div = document.createElement("div");
    div.classList.add("item-block");

    // ★ 「要修正」チェックボックスの追加
    const markWrapper = document.createElement("div");
    markWrapper.classList.add("mark-wrapper");
    
    const markCheckbox = document.createElement("input");
    markCheckbox.type = "checkbox";
    markCheckbox.id = `mark-${item}`;
    markCheckbox.classList.add("review-mark-checkbox");
    
    // ▼▼▼ 修正箇所: チェックボックスイベント ▼▼▼
    markCheckbox.addEventListener("change", () => {
      // 1. 見た目の切り替え
      if (markCheckbox.checked) {
        markedItems.add(item);
        div.classList.add("marked-item");
      } else {
        markedItems.delete(item);
        div.classList.remove("marked-item");
      }

      // 2. タイマーリセットと現在地への復帰 (本実験の回答フェーズのみ)
      if (!isReviewMode) {
        // 現在アクティブな（回答待ちの）項目を探す
        const currentActiveBlock = formElement.querySelector(".item-block:not(.locked)");

        if (currentActiveBlock) {
          // ★ タイマーリセット
          currentItemStartTime = Date.now();

          // ★ 自動スクロール
          setTimeout(() => {
            currentActiveBlock.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 200); 
        }
      }
    });
    // ▲▲▲ 修正箇所ここまで ▲▲▲

    const markLabel = document.createElement("label");
    markLabel.htmlFor = `mark-${item}`;
    markLabel.textContent = "あとで直す";
    markLabel.classList.add("mark-label");

    markWrapper.appendChild(markCheckbox);
    markWrapper.appendChild(markLabel);
    div.appendChild(markWrapper);


    const label = document.createElement("label");
    label.textContent = item;
    label.classList.add("item-name-label");

    const options = document.createElement("div");
    options.classList.add("options");

    const likertScale = document.createElement("div");
    likertScale.classList.add("likert-scale");

    const line = document.createElement("div");
    line.classList.add("likert-line");
    likertScale.appendChild(line);

    const itemWrapper = document.createElement("div");
    itemWrapper.classList.add("likert-item-wrapper");

    labelMap.forEach(opt => {
      const radioLabel = document.createElement("label");
      radioLabel.classList.add("likert-item");

      const radioInput = document.createElement("input");
      radioInput.type = "radio";
      radioInput.name = item;
      radioInput.value = opt.value;
      radioInput.required = true;

      const labelText = document.createElement("span");
      labelText.classList.add("likert-label");
      labelText.textContent = opt.label;

      const tick = document.createElement("span");
      tick.classList.add("likert-tick");

      const customRadio = document.createElement("span");
      customRadio.classList.add("likert-radio-custom");

      radioLabel.appendChild(radioInput);
      radioLabel.appendChild(labelText);
      radioLabel.appendChild(tick);
      radioLabel.appendChild(customRadio);

      itemWrapper.appendChild(radioLabel);
    });

    likertScale.appendChild(itemWrapper);
    options.appendChild(likertScale);

    div.appendChild(label);
    div.appendChild(options);
    formElement.appendChild(div);
  });

  // ==============================
  // 順序制御のための追加処理
  // ==============================

  const blocks = Array.from(formElement.querySelectorAll(".item-block"));

  // 最初以外は disable
  blocks.forEach((block, idx) => {
    if (idx !== 0) {
        block.querySelectorAll("input[type=radio]").forEach(r => r.disabled = true);
        block.querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = true);
    }
  });

  // 順序チェック関数
  function updateEnableStates() {
    if (isReviewMode) return;

    let firstUnansweredIndex = -1;

    // どこまで回答済みかを確認
    for (let i = 0; i < blocks.length; i++) {
      const answered = Array.from(
        blocks[i].querySelectorAll("input[type=radio]")
      ).some(r => r.checked);

      if (!answered) {
        firstUnansweredIndex = i;
        break;
      }
    }

    // 時間計測ロジック
    if (currentItemStartTime !== null) {
      let answeredItemIndex = -1;

      if (firstUnansweredIndex === -1) {
        // 全項目回答済み
        answeredItemIndex = blocks.length - 1;
      } else if (firstUnansweredIndex > 0) {
        // 途中回答
        answeredItemIndex = firstUnansweredIndex - 1;
      }

      if (answeredItemIndex !== -1) {
        const answeredItemName = currentShuffledItems[answeredItemIndex];

        if (currentTimingData[answeredItemName] && currentTimingData[answeredItemName].initial === null) {
          // ここでの duration は
          // 「直前の回答終了 または 直近のチェックボックス操作」から「今の回答」までの時間になる
          const duration = Date.now() - currentItemStartTime;
          currentTimingData[answeredItemName].initial = duration;
        }

        if (firstUnansweredIndex !== -1) {
          currentItemStartTime = Date.now();
        } else {
          currentItemStartTime = null; // 全項目完了
        }
      }
    }


    // 全て回答済み
    if (firstUnansweredIndex === -1) {
      blocks.forEach(block => {
        block.classList.add("locked");
        block.querySelectorAll("input[type=radio]").forEach(r => {
          r.disabled = false; 
        });
        block.querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = false);
      });

      if (onComplete) onComplete(formElement);
      return;
    }

    // 1. 回答済み項目はロックするが、チェックボックスは有効のまま
    for (let i = 0; i < firstUnansweredIndex; i++) {
      blocks[i].classList.add("locked");
      blocks[i].querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = false);
    }

    // 2. 次に回答するべき項目だけ enable
    blocks[firstUnansweredIndex].classList.remove("locked");
    blocks[firstUnansweredIndex]
      .querySelectorAll("input[type=radio]")
      .forEach(r => r.disabled = false);
    blocks[firstUnansweredIndex]
      .querySelectorAll("input[type=checkbox]")
      .forEach(c => c.disabled = false);

    // 3. それ以降の項目は全部 disable
    for (let i = firstUnansweredIndex + 1; i < blocks.length; i++) {
      blocks[i].classList.remove("locked");
      blocks[i].querySelectorAll("input[type=radio]").forEach(r => {
        r.disabled = true;
      });
      blocks[i].querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = true);
    }
  }

  formElement.querySelectorAll("input[type=radio]").forEach(r => {
    r.addEventListener("change", updateEnableStates);
  });

  updateEnableStates();
}

// ==========================
// 実験開始
// ==========================
function startExperiment() { loadAudio(); }

function loadAudio() {
  if (currentIndex >= order.length) return;

  isReviewMode = false;
  document.getElementById("decision-buttons").style.display = "none";
  document.getElementById("review-mode-container").style.display = "none";
  document.getElementById("review-controls").style.display = "none";
  const form = document.getElementById("evaluation-form");
  document.getElementById("evaluation-form").classList.remove("review-mode");

  document.getElementById("audio-label").innerText = `No.${currentIndex + 1}`;
  const player = document.getElementById("audio-player");
  player.src = order[currentIndex];
  player.load();

  isFirstPlay = true;
  // ★ フォーム生成前にタイミングデータとマーク状況をリセット
  currentTimingData = {};
  markedItems.clear();
  correctedItems.clear(); // ★追加: 修正済みリストもリセット

  currentShuffledItems.forEach(item => {
    // ※ currentShuffledItemsはgenerateEvaluationForm内で再設定される
  });
  
  generateEvaluationForm(form, showDecisionButtons);

  // データ構造の初期化
  currentShuffledItems.forEach(item => {
    currentTimingData[item] = { initial: null, reviews: [] };
  });

  // フォーム生成後、再生完了までロック
  form.querySelectorAll(".item-block").forEach(block => {
    block.classList.add("locked");
    block.querySelectorAll("input[type=radio]").forEach(r => r.disabled = true);
    block.querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = true);
  });

  playWithCooldown(player);
  form.scrollTop = 0;
}

// ==========================
// 音声ループ再生
// ==========================
function playWithCooldown(audioElement) {
  clearTimeout(repeatTimer);
  audioElement.currentTime = 0;
  
  // ★ [修正] ブラウザの自動再生ポリシー対策のエラーハンドリング
  const playPromise = audioElement.play();
  if (playPromise !== undefined) {
    playPromise.catch(error => {
      console.error("自動再生がブロックされました。ユーザー操作が必要です。", error);
      // 必要に応じてここに「再生ボタン」を表示する処理などを入れる
    });
  }

  audioElement.onended = () => {
    if (isFirstPlay) {
      isFirstPlay = false;
      
      const form = (audioElement.id === 'audio-player')
        ? document.getElementById("evaluation-form")
        : document.getElementById("test-form");

      const firstBlock = form.querySelector(".item-block");
      if (firstBlock) {
        firstBlock.classList.remove("locked");
        firstBlock.querySelectorAll("input[type=radio]").forEach(r => r.disabled = false);
        firstBlock.querySelectorAll("input[type=checkbox]").forEach(c => c.disabled = false);
      }
      currentItemStartTime = Date.now();
    }

    repeatTimer = setTimeout(() => {
      audioElement.currentTime = 0;
      audioElement.play().catch(e => console.error("ループ再生エラー:", e));
    }, 10000);
  };
}

// ==========================
// CSV出力 (★ 堅牢化)
// ==========================
function downloadCSV(totalTime = null) {
  let csvRows = [];
  csvRows.push(`イニシャル：${participantInitial}`);
  csvRows.push(`年齢：${participantAge}`);
  csvRows.push(`性別：${participantGender}`);
  csvRows.push("");

  let header = ["音声ファイル"];
  items.forEach(it => header.push(`${it}_response`));
  items.forEach(it => header.push(`${it}_initial_ms`));
  items.forEach(it => header.push(`${it}_review_durations_ms`));
  items.forEach(it => header.push(`${it}_pre_review_values`));

  csvRows.push(header.join(","));

  results.forEach(r => {
    // ★ [修正] ファイルパス区切り文字への依存を減らす
    let cleanAudioName = r.audio.split('/').pop(); 
    let row = [cleanAudioName];

    items.forEach(it => row.push(r.responses[it] ?? ""));

    items.forEach(it => {
      const initialTime = (r.timings && r.timings[it]) ? r.timings[it].initial : null;
      row.push(initialTime ?? "");
    });

    items.forEach(it => {
      const reviewData = (r.timings && r.timings[it]) ? r.timings[it].reviews : [];
      const durations = reviewData.map(rev => rev.duration_ms);
      row.push(durations.join(";"));
    });

    items.forEach(it => {
      const reviewData = (r.timings && r.timings[it]) ? r.timings[it].reviews : [];
      const preValues = reviewData.map(rev => rev.pre_value);
      row.push(preValues.join(";"));
    });

    csvRows.push(row.join(","));
  });

  if (totalTime) {
    const totalSeconds = Math.floor(totalTime);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    csvRows.push("");
    csvRows.push(`合計解答時間：${minutes}分${seconds}秒`);
  }

  const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
  const blob = new Blob([bom, csvRows.join("\n")], { type: "text/csv" });
  let url = URL.createObjectURL(blob);
  let a = document.createElement("a");
  a.href = url;
  a.download = "experiment_results_40sounds.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// script.js の downloadCSV 関数を以下のように差し替え・修正
function sendDataToGoogleSheets(totalTime) {
  // 1. 送信するデータオブジェクトを作成
  const payload = {
    initial: participantInitial,
    age: participantAge,
    gender: participantGender,
    totalTime: totalTime,
    results: results // 実験結果の配列
  };

  // 2. Google Apps ScriptのURL（手順1で取得したもの）
  const GAS_URL = "https://script.google.com/macros/s/AKfycbyQRt5GNpgf1C77xHsSA0tS3OcEwtTZw0jubJTmR3eIbNqCSfdP9iMc16FhOkRdsFcA/exec";

  // 3. データを送信
  fetch(GAS_URL, {
    method: "POST",
    mode: "no-cors", // 重要: Googleへの送信にはno-cors指定が一般的
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  })
  .then(() => {
    alert("データが送信されました。ご協力ありがとうございました！");
    // 必要であればここでダウンロードも併用可能です
  })
  .catch((error) => {
    console.error("Error:", error);
    alert("送信に失敗しました。画面を閉じずに管理者へ連絡してください。");
    // 念のためバックアップとしてダウンロードを実行
    downloadCSV(totalTime); 
  });
}

// document.getElementById("end-btn") のイベントリスナーも修正
document.getElementById("end-btn").addEventListener("click", () => {
  experimentEndTime = Date.now();
  const elapsed = ((experimentEndTime - experimentStartTime) / 1000).toFixed(2);
  
  // downloadCSV(elapsed); // ← 元のコード
  sendDataToGoogleSheets(elapsed); // ← 新しい関数を呼ぶ
});

// ==========================
// ヘルパー関数
// ==========================
function checkedSelector(name) {
  if (window.CSS && CSS.escape) {
    return `input[name="${CSS.escape(name)}"]:checked`;
  } else {
    const esc = name.replace(/(["\\])/g, '\\$1');
    return `input[name="${esc}"]:checked`;
  }
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// ==========================
// ★ 新関数：項目修正のキャンセル
// ==========================
function cancelReviewItem(form, reviewContainer, itemSelection, reviewControls) {
  // 1. 値を元に戻す
  if (currentReviewItemName && currentReviewPreValue !== null) {
    const selector = `input[name="${currentReviewItemName}"][value="${currentReviewPreValue}"]`;
    const originalInput = form.querySelector(selector);
    if (originalInput) {
      originalInput.checked = true;
    }
  }

  // 2. 変数リセット
  currentReviewItemName = null;
  currentReviewPreValue = null;
  currentItemStartTime = null;

  // 3. 選択画面に戻る (backToSelectionを再利用)
  backToSelection(form, reviewContainer, itemSelection, reviewControls);
}

// ==========================
// ★ 新関数：修正モード自体を抜けて元のボタンに戻る
// ==========================
function exitReviewMode(form, decisionButtons, reviewContainer) {
  isReviewMode = false;
  reviewContainer.style.display = "none";
  decisionButtons.style.display = "flex"; // 「回答し直す」「次へ」ボタンに戻る

  form.classList.remove("review-mode");
  
  // 全ての項目をロック状態に戻す（通常回答完了時と同じ状態）
  form.querySelectorAll(".item-block").forEach(block => {
    block.classList.remove("review-target");
    block.classList.add("locked");
    block.querySelectorAll("input[type=radio]").forEach(r => {
      r.disabled = false; // ロック中だが値は保持
      // 操作はCSS(.locked pointer-events: none)で防がれている
    });
  });
}