import { el, card } from "./dom.js";
import { renderSpeechActivity } from "./speech-activity-renderer.js";

export async function renderActivity(root, state, { sequenceId, activityId }, { t, navigate }) {
  const sequence = state.sequences.find(item => item.sequenceId === sequenceId);
  if (!sequence) {
    root.append(el("p", "empty-state", "المقطع غير موجود."));
    return;
  }
  const activity = sequence.learningStages.flatMap(stage => stage.activities).find(item => item.activityId === activityId);
  if (!activity) {
    root.append(el("p", "empty-state", "النشاط غير متاح في هذا المقطع."));
    return;
  }
  if (["speaking", "speech", "pronunciation"].includes(activity.activityType) ||
      ["speech", "speech-to-text"].includes(activity.interaction?.responseType)) {
    await renderSpeechActivity(root, state, activity, { t, navigate });
    return;
  }

  const panel = card("content-card activity-card");
  panel.append(
    el("p", "eyebrow", "ACTIVITY · " + activity.activityType),
    el("h1", "", t(activity.title)),
    el("p", "activity-instructions", t(activity.instructions)),
    el("p", "activity-prompt ltr-content", t(activity.interaction.prompt))
  );
  const options = el("div", "choice-list");
  let selected = null;
  for (const option of activity.interaction.options || []) {
    const label = el("label", "choice");
    const input = el("input");
    input.type = "radio";
    input.name = "answer";
    input.value = option.optionId;
    input.addEventListener("change", () => { selected = input.value; });
    label.append(input, el("span", "ltr-content", option.text));
    options.append(label);
  }
  panel.append(options);
  const feedback = el("div", "feedback-panel");
  feedback.hidden = true;
  panel.append(feedback);
  const actions = el("div", "activity-actions");
  const back = el("button", "button ghost", "العودة للمراحل");
  back.type = "button";
  back.addEventListener("click", () => navigate("learn/" + sequence.sequenceId));
  const submit = el("button", "button", "تحقق من الإجابة");
  submit.type = "button";
  actions.append(back, submit);
  panel.append(actions);
  root.append(panel);

  const learnerId = state.learnerId || "anonymous";
  const session = state.engines.activityEngine.start(activity, { learnerId, sequenceId });
  submit.addEventListener("click", async () => {
    if (!selected) {
      feedback.hidden = false;
      feedback.className = "feedback-panel incorrect";
      feedback.textContent = "اختر إجابة أولاً.";
      return;
    }
    submit.disabled = true;
    try {
      const availableActivities = sequence.learningStages.flatMap(stage => stage.activities);
      const result = await state.engines.activityEngine.submitAnswer(
        session.sessionId, { optionId: selected }, { availableActivities }
      );
      feedback.hidden = false;
      feedback.replaceChildren();
      feedback.className = "feedback-panel " + (result.evaluation.correct ? "correct" : "incorrect");
      const mark = el("span", "result-mark " + (result.evaluation.correct ? "good" : "bad"), result.evaluation.correct ? "✓" : "✕");
      const message = t(result.feedback.message) || (result.evaluation.correct ? "إجابة صحيحة." : "ليست الإجابة الصحيحة.");
      feedback.append(mark, el("span", "", message));
      if (result.feedback.kind === "hint") feedback.append(el("p", "hint-label", "تلميح " + result.feedback.hintLevel + ": " + message));
      if (result.feedback.solutionRevealed) feedback.append(el("p", "muted", "انتهت المحاولات المتاحة."));
      if (result.completed) {
        submit.textContent = "اكتمل النشاط";
        feedback.append(el("p", "badge-pill", "+" + result.xp.points + " XP"));
        submit.disabled = true;
      } else {
        submit.disabled = !result.feedback.retryAllowed;
        submit.textContent = result.feedback.retryAllowed ? "حاول مرة أخرى" : "انتهى النشاط";
      }
    } catch (error) {
      feedback.hidden = false;
      feedback.textContent = "تعذر حفظ المحاولة: " + error.message;
      submit.disabled = false;
    }
  });
}
