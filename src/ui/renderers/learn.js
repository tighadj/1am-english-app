import { el, card } from "./dom.js";

export async function renderLearn(root, state, { t, navigate, sequenceId } = {}) {
  const selectedId = sequenceId || state.sequences[0]?.sequenceId;
  const sequence = state.sequences.find(item => item.sequenceId === selectedId);
  if (!sequence) {
    root.append(el("p", "empty-state", "المقطع التعليمي غير موجود."));
    const back = el("button", "button secondary", "العودة إلى المقاطع");
    back.type = "button";
    back.addEventListener("click", () => navigate("home"));
    root.append(back);
    return;
  }
  root.append(el("h1", "", t("مسار التعلم") + " · " + t(sequence.title)));
  root.append(el("p", "muted", "تسع مراحل مرتبة وفق التسلسل البيداغوجي المعتمد."));
  const switcher = el("div", "sequence-grid");
  for (const item of state.sequences) {
    const select = el("button", item.sequenceId === selectedId ? "button" : "button secondary", t(item.title));
    select.type = "button";
    select.disabled = item.sequenceId === selectedId;
    select.addEventListener("click", () => navigate("learn/" + item.sequenceId));
    switcher.append(select);
  }
  root.append(switcher);
  for (const stage of [...sequence.learningStages].sort((a, b) => a.stageOrder - b.stageOrder)) {
    const panel = card("content-card section");
    const row = el("div", "split");
    row.append(el("span", "stage-index", stage.stageOrder), el("div", "", t(stage.title)));
    panel.append(row);
    for (const activity of stage.activities) {
      const action = el("button", "button secondary", t(activity.title));
      action.type = "button";
      action.addEventListener("click", () => navigate("activity/" + sequence.sequenceId + "/" + activity.activityId));
      panel.append(action);
    }
    if (!stage.activities.length) panel.append(el("p", "muted", "سيُضاف النشاط عند توفر محتواه."));
    root.append(panel);
  }
}
