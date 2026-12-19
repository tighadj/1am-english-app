import { el, card, heading } from "./dom.js";

export async function renderHome(root, state, { t, navigate }) {
  const { course, sequences, repositories, learnerId = "anonymous" } = state;
  const hero = card("hero");
  hero.append(
    el("p", "eyebrow", "1AM ENGLISH · LEARN AT YOUR PACE"),
    el("h1", "", t("مرحباً بك في فضاء التعلم")),
    el("p", "", t("تعلّم الإنجليزية خطوة بخطوة، وتابع تقدمك في كل مرحلة."))
  );
  root.append(hero);
  heading(root, t(course.title), t(course.subject));
  const xp = (await repositories.xpEvents.list()).reduce((sum, item) => sum + Number(item.points || 0), 0);
  const badges = await repositories.badges.list();
  const stats = el("div", "stats-grid section");
  for (const [label, value] of [["نقاط XP", xp], ["الشارات", badges.length], ["المقاطع التعليمية", sequences.length]]) {
    const item = card("stat-card");
    item.append(el("p", "muted", label), el("p", "stat-value", value));
    stats.append(item);
  }
  root.append(stats);

  heading(root, "المقاطع التعليمية", "اختر المقطع الذي تريد متابعته.");
  const grid = el("div", "sequence-grid");
  for (const sequence of sequences) {
    const progress = await repositories.progress.get(learnerId + ":" + sequence.sequenceId) || { completedActivityIds: [] };
    const total = sequence.learningStages.reduce((sum, stage) => sum + stage.activities.length, 0);
    const completed = (progress.completedActivityIds || []).length;
    const item = card("content-card sequence-card");
    item.append(
      el("span", "sequence-number", sequence.sequenceOrder || sequences.indexOf(sequence) + 1),
      el("h3", "", t(sequence.title)),
      el("p", "muted", t(sequence.description)),
      el("p", "muted", completed + " / " + total + " نشاط مكتمل")
    );
    const start = el("button", "button secondary", completed ? "متابعة المقطع" : "ابدأ المقطع");
    start.type = "button";
    start.addEventListener("click", () => navigate("learn/" + sequence.sequenceId));
    item.append(start);
    grid.append(item);
  }
  root.append(grid);
}
