import { setIcon } from "obsidian";
import { ReviewQueueStats, WeakTrap } from "./engine";

export function renderReviewStatus(
  host: HTMLElement,
  review: ReviewQueueStats,
  traps: WeakTrap[],
  onStartTraps?: () => void
): HTMLElement | null {
  const showCounter = review.due > 0 || review.closedToday > 0;
  const showTraps = traps.length > 0 && Boolean(onStartTraps);
  if (!showCounter && !showTraps) return null;

  const wrap = host.createDiv({ cls: "mgt-review-status" });

  if (showCounter) {
    const line = wrap.createDiv({ cls: "mgt-review-line" });
    const icon = line.createSpan({ cls: "mgt-review-icon" });
    setIcon(icon, "calendar-check");
    line.createSpan({
      text:
        review.due === 0
          ? "На сегодня закрыто"
          : `Закрыто ${review.closedToday} · в очереди ${review.due}`
    });
  }

  if (showTraps && onStartTraps) {
    const chip = wrap.createEl("button", {
      cls: "mgt-trap-chip",
      attr: { "aria-label": "Твои ловушки: короткий прогон" }
    });
    chip.type = "button";
    const icon = chip.createSpan({ cls: "mgt-trap-icon" });
    setIcon(icon, "target");
    chip.createSpan({ cls: "mgt-trap-label", text: "Твои ловушки" });
    chip.createSpan({
      cls: "mgt-trap-names",
      text: traps.map((trap) => trap.topic.title).join(" · ")
    });
    chip.addEventListener("click", onStartTraps);
  }

  return wrap;
}
