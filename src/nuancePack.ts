import { GrammarExercise } from "./types";

function nuance(
  id: string,
  topicId: string,
  pair: [string, string],
  prompt: string,
  options: string[],
  correct: number,
  explanation: string
): GrammarExercise {
  return {
    id: `nu-${id}`,
    topicId,
    type: "nuance",
    prompt,
    pair,
    options,
    answer: options[correct],
    explanation,
    origin: "pack"
  };
}

export const NUANCE_EXERCISES: GrammarExercise[] = [
  // Past modals
  nuance(
    "pm-1",
    "modals-past-deduction",
    ["He must have called her.", "He should have called her."],
    "Что значит второе предложение?",
    ["Он наверняка позвонил", "Ему стоило позвонить (но, видимо, не позвонил)"],
    1,
    "must have + V3 — уверенный вывод о прошлом; should have + V3 — упрёк или сожаление: надо было, но не сделал."
  ),
  nuance(
    "pm-2",
    "modals-past-deduction",
    ["She can't have seen us.", "She couldn't see us."],
    "Что значит первое предложение?",
    ["Она не смогла нас увидеть (не было условий)", "Не может быть, чтобы она нас видела"],
    1,
    "can't have + V3 — уверенность, что действия не было; couldn't + V1 — не могла сделать в прошлом (условия, способность)."
  ),
  nuance(
    "pm-3",
    "modals-past-deduction",
    ["They might have left already.", "They must have left already."],
    "Где говорящий менее уверен?",
    ["В первом", "Во втором", "Одинаково уверен"],
    0,
    "might have + V3 — лишь возможность; must have + V3 — почти полная уверенность."
  ),
  nuance(
    "pm-4",
    "modals-past-deduction",
    ["I should have gone.", "I shouldn't have gone."],
    "Что значит второе предложение?",
    ["Надо было пойти (не пошёл)", "Зря пошёл (пошёл, а не стоило)"],
    1,
    "should have + V3 — сожаление о том, чего не сделал; shouldn't have + V3 — сожаление о том, что сделал."
  ),

  // Gerund vs Infinitive with a change of meaning
  nuance(
    "gi-1",
    "gerund-infinitive",
    ["He stopped smoking.", "He stopped to smoke."],
    "Что значит первое предложение?",
    ["Он бросил курить", "Он остановился, чтобы покурить"],
    0,
    "stop + V-ing — прекратить действие; stop + to V — остановиться ради другого действия."
  ),
  nuance(
    "gi-2",
    "gerund-infinitive",
    ["I remember locking the door.", "I remembered to lock the door."],
    "Что значит первое предложение?",
    ["Я не забыл запереть дверь", "Я помню, как запирал дверь"],
    1,
    "remember + V-ing — помнить о том, что уже было; remember + to V — не забыть сделать."
  ),
  nuance(
    "gi-3",
    "gerund-infinitive",
    ["He forgot to lock the car.", "He forgot locking the car."],
    "Что значит первое предложение?",
    ["Он не запер машину", "Он запер машину, но не помнит этого"],
    0,
    "forget + to V — не сделать по забывчивости; forget + V-ing — не помнить о том, что сделал."
  ),
  nuance(
    "gi-4",
    "gerund-infinitive",
    ["Try to open the window.", "Try opening the window."],
    "Что значит второе предложение?",
    ["Приложи усилие — возможно, не получится", "Попробуй как эксперимент: вдруг станет прохладнее"],
    1,
    "try to V — пытаться, прилагая усилие; try V-ing — пробовать как способ решить проблему."
  ),
  nuance(
    "gi-5",
    "gerund-infinitive",
    ["I regret to tell you that the flight is cancelled.", "I regret telling you the secret."],
    "Какое предложение — о сожалении по поводу прошлого поступка?",
    ["Первое", "Второе"],
    1,
    "regret + to V — с сожалением сообщать; regret + V-ing — жалеть о том, что сделал."
  ),
  nuance(
    "gi-6",
    "gerund-infinitive",
    ["He went on talking for an hour.", "He went on to talk about prices."],
    "Что значит второе предложение?",
    ["Он продолжал говорить о том же", "Затем он перешёл к новой теме"],
    1,
    "go on + V-ing — продолжать то же действие; go on + to V — перейти к следующему действию."
  ),

  // Used to vs be used to
  nuance(
    "ut-1",
    "habits-used-to-would",
    ["I used to live in Rome.", "I am used to living in Rome."],
    "Что значит второе предложение?",
    ["Раньше я жил в Риме", "Я привык жить в Риме"],
    1,
    "used to + V1 — прошлая привычка или состояние; be used to + V-ing — быть привычным к чему-то."
  ),
  nuance(
    "ut-2",
    "habits-used-to-would",
    ["She got used to the noise.", "She used to hate the noise."],
    "Какое предложение описывает процесс привыкания?",
    ["Первое", "Второе"],
    0,
    "get used to + noun/V-ing — привыкать; used to + V1 — то, что было раньше, а теперь нет."
  ),
  nuance(
    "ut-3",
    "habits-used-to-would",
    ["We used to walk to school.", "We were used to walking to school."],
    "Что значит первое предложение?",
    ["Раньше мы ходили в школу пешком (теперь нет)", "Нам было привычно ходить пешком"],
    0,
    "used to + V1 — прошлая регулярность, которой больше нет; were used to + V-ing — состояние привычности."
  ),

  // few / a few, little / a little
  nuance(
    "fw-1",
    "quantifiers-count-uncount",
    ["He has few friends.", "He has a few friends."],
    "Что значит первое предложение?",
    ["Друзей мало — почти нет (негативно)", "Есть несколько друзей (позитивно)"],
    0,
    "few — «почти нет», оценка отрицательная; a few — «несколько», оценка положительная."
  ),
  nuance(
    "fw-2",
    "quantifiers-count-uncount",
    ["We have little time.", "We have a little time."],
    "Что значит второе предложение?",
    ["Времени почти нет", "Немного времени есть"],
    1,
    "little — «почти нет» (с неисчисляемыми); a little — «немного, но достаточно»."
  ),
  nuance(
    "fw-3",
    "quantifiers-count-uncount",
    ["Few people came to the party.", "A few people came to the party."],
    "В каком предложении говорящий разочарован?",
    ["В первом", "Во втором", "Оба нейтральны"],
    0,
    "Few подчёркивает нехватку; a few — нейтральный или положительный тон."
  ),

  // needn't have vs didn't need to
  nuance(
    "nd-1",
    "modals-obligation",
    ["You needn't have brought a gift.", "You didn't need to bring a gift."],
    "Что значит первое предложение?",
    ["Ты принёс подарок, хотя это было не нужно", "Подарок был не нужен (принёс ли — не сказано)"],
    0,
    "needn't have + V3 — сделал зря; didn't need to + V1 — не было необходимости, а сделал ли — неизвестно."
  ),
  nuance(
    "nd-2",
    "modals-obligation",
    ["I needn't have hurried.", "I didn't need to hurry, so I walked slowly."],
    "В каком предложении человек торопился зря?",
    ["В первом", "Во втором"],
    0,
    "needn't have + V3 подразумевает, что действие уже было выполнено без необходимости."
  ),

  // Present Perfect vs Past Simple
  nuance(
    "pp-1",
    "tenses-pp-vs-past",
    ["I have lost my keys.", "I lost my keys."],
    "Что значит первое предложение?",
    ["Ключей нет до сих пор", "Потерял когда-то — сейчас уже мог найти"],
    0,
    "Present Perfect связывает прошлое с настоящим (результат важен сейчас); Past Simple просто называет факт в прошлом."
  ),
  nuance(
    "pp-2",
    "tenses-pp-vs-past",
    ["She has lived in Paris for ten years.", "She lived in Paris for ten years."],
    "Что значит второе предложение?",
    ["Она до сих пор живёт в Париже", "Теперь она в Париже не живёт"],
    1,
    "Present Perfect + for — период, продолжающийся до сейчас; Past Simple + for — закончившийся период."
  ),
  nuance(
    "pp-3",
    "tenses-pp-vs-past",
    ["I've seen him this morning.", "I saw him this morning."],
    "Какое предложение естественно, пока утро ещё не закончилось?",
    ["Первое", "Второе"],
    0,
    "Если период (this morning) ещё идёт — Present Perfect; если уже закончился — Past Simple."
  ),

  // Mixed conditionals
  nuance(
    "mc-1",
    "cond-third-mixed",
    [
      "If I had left earlier, I would be at home now.",
      "If I had left earlier, I would have been at home an hour ago."
    ],
    "Что значит первое предложение?",
    ["Результат относится к прошлому", "Прошлое действие повлияло на настоящее"],
    1,
    "Смешанное условное: if + had + V3 (прошлое), would + V1 (результат сейчас)."
  ),
  nuance(
    "mc-2",
    "cond-third-mixed",
    ["If she were braver, she would have applied.", "If she had been braver, she would have applied."],
    "Чем отличается первое предложение?",
    ["Речь о постоянной черте характера", "Речь об одной прошлой ситуации"],
    0,
    "If + were (настоящее, общая характеристика) в сочетании с would have + V3 (конкретный результат в прошлом)."
  ),

  // could vs was able to
  nuance(
    "ab-1",
    "modals-ability-permission",
    ["Yesterday he could finish the report.", "Yesterday he was able to finish the report."],
    "Какое предложение звучит естественно?",
    ["Первое", "Второе"],
    1,
    "Для одного конкретного успеха в прошлом используют was able to / managed to; could — общая способность."
  ),
  nuance(
    "ab-2",
    "modals-ability-permission",
    ["She could play the piano as a child.", "She was able to win the competition."],
    "Что выражает каждое предложение?",
    ["Первое — общую способность, второе — разовый успех", "Первое — разовый успех, второе — общую способность"],
    0,
    "could — умение вообще; was able to — получилось в конкретной ситуации."
  )
];
