const characters = [
  { id: "none", name: "空位", baseSpeed: 0 },
  { id: "yaoguang", name: "爻光", baseSpeed: 101 },
  { id: "huohua", name: "火花", baseSpeed: 107 },
  { id: "silver-wolf-999", name: "银狼 LV.999", baseSpeed: 110 },
  { id: "feiying", name: "绯英", baseSpeed: 111 },
  { id: "trailblazer-elation", name: "开拓者（欢愉）", baseSpeed: 100 },
  { id: "custom", name: "自定义欢愉角色", baseSpeed: 100 },
];

const coefficients = [0.2, 0.1, 0.05, 0.025];

const battleModes = {
  normal: {
    name: "普通轮次",
    hint: "普通模式：首轮较长，后续每轮累加",
    firstCycle: 150,
    nextCycle: 100,
  },
  arbitration: {
    name: "异象仲裁",
    hint: "异象仲裁：首轮更长，波次不重置",
    firstCycle: 300,
    nextCycle: 100,
  },
};

const speedBuffs = {
  yaoguangE2: { percent: 0.12, flat: 0 },
  hyacineE2: { percent: 0.3, flat: 0 },
  ruanMei: { percent: 0.1, flat: 0 },
  huohuoE1: { percent: 0.12, flat: 0 },
  astaUlt: { percent: 0, flat: 57 },
};

const state = {
  mode: "normal",
  slots: Array.from({ length: 4 }, () => ({
    characterId: "none",
    baseSpeed: 0,
  })),
  buffs: {
    yaoguangE2: false,
    hyacineE2: false,
    ruanMei: false,
    huohuoE1: false,
    astaUlt: false,
  },
};

const teamGrid = document.querySelector("#teamGrid");
const ahaSpeedNode = document.querySelector("#ahaSpeed");
const participantTotalNode = document.querySelector("#participantTotal");
const contributionList = document.querySelector("#contributionList");
const participantCount = document.querySelector("#participantCount");
const modeHint = document.querySelector("#modeHint");
const timelineRange = document.querySelector("#timelineRange");
const timeline = document.querySelector("#timeline");
const buffGrid = document.querySelector("#buffGrid");

function optionHtml(items, selectedId) {
  return items
    .map((item) => `<option value="${item.id}" ${item.id === selectedId ? "selected" : ""}>${item.name}</option>`)
    .join("");
}

function fixed(value) {
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

function getModeTotalAv(mode, cycleCount) {
  return mode.firstCycle + Math.max(0, cycleCount - 1) * mode.nextCycle;
}

function getCycleMarkers(mode, cycleCount) {
  return Array.from({ length: cycleCount }, (_, index) => ({
    type: "marker",
    label: `第 ${index + 1} 轮结束`,
    time: getModeTotalAv(mode, index + 1),
  }));
}

function getActiveBuffTotal() {
  return Object.entries(state.buffs).reduce(
    (total, [key, enabled]) => {
      if (!enabled) return total;
      const buff = speedBuffs[key];
      return {
        percent: total.percent + buff.percent,
        flat: total.flat + buff.flat,
      };
    },
    { percent: 0, flat: 0 },
  );
}

function getSlotDetails(slot, index) {
  const character = characters.find((item) => item.id === slot.characterId) ?? characters[0];
  const baseSpeed = Number(slot.baseSpeed) || 0;
  const buff = getActiveBuffTotal();
  const speed = baseSpeed <= 0 ? 0 : baseSpeed * (1 + buff.percent) + buff.flat;

  return {
    index,
    character,
    base: baseSpeed,
    percentBuff: buff.percent,
    flatBuff: buff.flat,
    speed,
    active: character.id !== "none" && speed > 0,
  };
}

function renderSlots() {
  teamGrid.innerHTML = state.slots
    .map((slot, index) => {
      const details = getSlotDetails(slot, index);

      return `
        <article class="character-card">
          <div class="card-head">
            <div class="slot-title">欢愉位 ${index + 1}</div>
            <div class="speed-pill">${fixed(details.speed)}</div>
          </div>
          <div class="card-body">
            <div class="form-grid">
              <label>
                角色
                <select data-slot="${index}" data-field="characterId">${optionHtml(characters, slot.characterId)}</select>
              </label>
              <label>
                速度
                <input data-slot="${index}" data-field="baseSpeed" type="number" min="0" step="0.1" value="${slot.baseSpeed}" />
              </label>
            </div>
            <div class="breakdown">
              <div class="metric"><span>面板速度</span><strong>${fixed(details.base)}</strong></div>
              <div class="metric"><span>局内速度</span><strong>${fixed(details.speed)}</strong></div>
              <div class="metric"><span>阿哈权重</span><strong>自动排序</strong></div>
              <div class="metric"><span>额外加成</span><strong>+${fixed(details.percentBuff * 100)}% / +${fixed(details.flatBuff)}</strong></div>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function calculate() {
  const details = state.slots.map(getSlotDetails);
  const participants = details
    .filter((item) => item.active)
    .sort((a, b) => b.speed - a.speed)
    .slice(0, 4);
  const contribution = participants.reduce((sum, item, index) => sum + item.speed * coefficients[index], 0);
  const ahaSpeed = 80 + contribution;
  const ahaAv = 10000 / ahaSpeed;

  const activeUnits = details.filter((item) => item.active);

  return { details, participants, activeUnits, ahaSpeed, ahaAv };
}

function getActionRows(result, totalAv) {
  const units = [
    ...result.activeUnits.map((item) => ({
      key: `slot-${item.index}`,
      name: item.character.name,
      speed: item.speed,
      av: 10000 / item.speed,
      type: "character",
    })),
    {
      key: "aha",
      name: "阿哈",
      speed: result.ahaSpeed,
      av: result.ahaAv,
      type: "aha",
    },
  ].filter((unit) => Number.isFinite(unit.av) && unit.av > 0);

  return units
    .flatMap((unit) => {
      const actions = [];
    for (let time = unit.av, count = 1; time <= totalAv + 0.0001; time += unit.av, count += 1) {
      actions.push({ ...unit, time, count });
    }
      return actions;
    })
    .sort((a, b) => a.time - b.time || (a.type === "aha" ? -1 : 1));
}

function renderTimeline(result) {
  const mode = battleModes[state.mode];
  const cycleCount = Number(timelineRange.value) || 3;
  const totalAv = getModeTotalAv(mode, cycleCount);
  const rows = [...getActionRows(result, totalAv), ...getCycleMarkers(mode, cycleCount)].sort(
    (a, b) => a.time - b.time || (a.type === "marker" ? 1 : -1),
  );
  let actionOrder = 0;

  timeline.innerHTML = `
    ${
      rows.length
        ? rows
            .map((row) => {
              if (row.type !== "marker") row.order = ++actionOrder;
              return row;
            })
            .map(
              (row) => `
                ${
                  row.type === "marker"
                    ? `<div class="timeline-marker">
                        <span>${row.label}</span>
                        <span>${fixed(row.time)}</span>
                      </div>`
                    : `<div class="timeline-row ${row.type === "aha" ? "aha-row" : ""}">
                        <span class="turn-index">${row.order}</span>
                        <span class="turn-name">${row.name}</span>
                        <span class="turn-meta">第 ${row.count} 次</span>
                        <span class="turn-speed">${fixed(row.speed)} 速</span>
                        <span class="turn-position">${fixed(row.time)}</span>
                      </div>`
                }
              `,
            )
            .join("")
        : `<p class="empty-state">还没有可显示的单位。</p>`
    }
  `;
}

function renderResults() {
  const result = calculate();
  ahaSpeedNode.textContent = fixed(result.ahaSpeed);
  participantTotalNode.textContent = `${result.participants.length} 人`;
  participantCount.textContent = `${result.participants.length} / 4`;

  if (result.participants.length === 0) {
    contributionList.innerHTML = `<p class="empty-state">还没有选择欢愉角色。当前只显示阿哈基础速度 80。</p>`;
  } else {
    contributionList.innerHTML = result.participants
      .map((item, index) => {
        const coef = coefficients[index];
        return `
          <li>
            <div class="contribution-main">
              <span>${item.character.name}</span>
              <span>+${fixed(item.speed * coef)}</span>
            </div>
            <div class="contribution-sub">${fixed(item.speed)} × ${coef}</div>
          </li>
        `;
      })
      .join("");
  }

  const mode = battleModes[state.mode];
  modeHint.textContent = mode.hint;
  renderTimeline(result);
}

function syncBaseSpeed(slotIndex) {
  const slot = state.slots[slotIndex];
  const character = characters.find((item) => item.id === slot.characterId) ?? characters[0];
  slot.baseSpeed = character.baseSpeed;
}

function updateField(event) {
  const target = event.target;
  const slotIndex = Number(target.dataset.slot);
  const field = target.dataset.field;
  if (!field) return;

  if (Number.isInteger(slotIndex)) {
    const slot = state.slots[slotIndex];
    if (target.type === "number") {
      slot[field] = Number(target.value) || 0;
    } else {
      slot[field] = target.value;
      if (field === "characterId") syncBaseSpeed(slotIndex);
    }
    renderSlots();
  }
  renderResults();
}

function setMode(event) {
  const button = event.target.closest(".mode-button");
  if (!button) return;

  state.mode = button.dataset.mode;
  document.querySelectorAll(".mode-button").forEach((item) => {
    item.classList.toggle("active", item.dataset.mode === state.mode);
  });
  renderResults();
}

function updateBuff(event) {
  const input = event.target.closest("input[data-buff]");
  if (!input) return;

  state.buffs[input.dataset.buff] = input.checked;
  renderSlots();
  renderResults();
}

teamGrid.addEventListener("input", updateField);
teamGrid.addEventListener("change", updateField);
timelineRange.addEventListener("change", renderResults);
document.querySelector(".mode-switch").addEventListener("click", setMode);
buffGrid.addEventListener("change", updateBuff);

renderSlots();
renderResults();
