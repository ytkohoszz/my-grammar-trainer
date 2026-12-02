import { GrammarExercise } from "./types";

export const PROOFREAD_EXERCISES: GrammarExercise[] = [
  {
    id: "pr-pp-1",
    topicId: "tenses-pp-vs-past",
    type: "proofread",
    prompt:
      "Mark lived in Berlin since 2022 and still enjoys the city. He worked at the same lab since three years before getting promoted.",
    answer: "has lived / for",
    explanation:
      "Since до настоящего момента требует Present Perfect (has lived); длительность периода вводится предлогом for.",
    fixes: [
      {
        wordIndex: 1,
        options: ["has lived", "was living", "lives"],
        answer: "has lived",
        explanation: "С маркером since до настоящего момента нужен Present Perfect."
      },
      {
        wordIndex: 17,
        options: ["for", "from", "during"],
        answer: "for",
        explanation: "Для длительности (three years) используется for, а не since."
      }
    ]
  },
  {
    id: "pr-ps-1",
    topicId: "tenses-present-simple-vs-cont",
    type: "proofread",
    prompt:
      "Normally Alex drink black coffee, but right now he tries a new matcha latte. He is sitting by the window because the café opens early.",
    answer: "drinks / is trying",
    explanation:
      "Привычка в 3-м лице ед. ч. — Present Simple (drinks); процесс прямо сейчас — Present Continuous (is trying).",
    fixes: [
      {
        wordIndex: 2,
        options: ["drinks", "is drinking", "drank"],
        answer: "drinks",
        explanation: "Постоянная привычка (Normally) в 3-м лице ед. ч.: drinks."
      },
      {
        wordIndex: 9,
        options: ["is trying", "tried", "has tried"],
        answer: "is trying",
        explanation: "Маркер «right now» требует Present Continuous (is trying)."
      }
    ]
  },
  {
    id: "pr-cond2-1",
    topicId: "cond-second",
    type: "proofread",
    prompt:
      "If I have a quieter workspace, I would finish the draft twice as fast. If I am you, I'd switch off notifications during the morning block.",
    answer: "had / were",
    explanation:
      "В условии Second Conditional после if используется Past Simple (had / were).",
    fixes: [
      {
        wordIndex: 2,
        options: ["had", "would have", "will have"],
        answer: "had",
        explanation: "В условии Second Conditional ставится Past Simple (had)."
      },
      {
        wordIndex: 16,
        options: ["were", "will be", "would be"],
        answer: "were",
        explanation: "Устойчивая форма совета во Second Conditional: «If I were you»."
      }
    ]
  },
  {
    id: "pr-cond3-1",
    topicId: "cond-third-mixed",
    type: "proofread",
    prompt:
      "If we checked the forecast earlier, we would have brought rain jackets. We wouldn't be soaked right now if we took the metro instead.",
    answer: "had checked / had taken",
    explanation:
      "Нереальное условие в прошлом (Third и Mixed Conditional) строится через Past Perfect (had + V3).",
    fixes: [
      {
        wordIndex: 2,
        options: ["had checked", "would check", "have checked"],
        answer: "had checked",
        explanation: "Third Conditional: в части с if нужен Past Perfect (had checked)."
      },
      {
        wordIndex: 20,
        options: ["had taken", "would take", "have taken"],
        answer: "had taken",
        explanation: "Mixed Conditional: прошлое условие (had taken) влияет на сейчас."
      }
    ]
  },
  {
    id: "pr-mod-1",
    topicId: "modals-obligation",
    type: "proofread",
    prompt:
      "Entry to the gallery is free on Sundays, so you mustn't buy a ticket. However, visitors needn't touch the sculptures under any circumstances.",
    answer: "don't have to / mustn't",
    explanation:
      "Отсутствие необходимости — don't have to; прямой строгий запрет — mustn't.",
    fixes: [
      {
        wordIndex: 10,
        options: ["don't have to", "can't", "shouldn't"],
        answer: "don't have to",
        explanation: "Не обязательно покупать билет — don't have to (а не запрет)."
      },
      {
        wordIndex: 16,
        options: ["mustn't", "don't have to", "might not"],
        answer: "mustn't",
        explanation: "Строгий запрет («ни при каких обстоятельствах») — mustn't."
      }
    ]
  },
  {
    id: "pr-modp-1",
    topicId: "modals-past-deduction",
    type: "proofread",
    prompt:
      "The streets are completely dry, so it must have rained heavily last night. Still, you shouldn't have brought a spare jacket — the wind is freezing.",
    answer: "can't / should",
    explanation:
      "Невозможность в прошлом по фактам — can't have V3; сожаление о невыполненном — should have V3.",
    fixes: [
      {
        wordIndex: 7,
        options: ["can't", "should", "needn't"],
        answer: "can't",
        explanation: "Улицы сухие → логическая невозможность дождя (can't have rained)."
      },
      {
        wordIndex: 15,
        options: ["should", "can't", "needn't"],
        answer: "should",
        explanation: "«Следовало взять куртку» — should have + V3."
      }
    ]
  },
  {
    id: "pr-art-1",
    topicId: "articles-definite-indefinite",
    type: "proofread",
    prompt:
      "He is a honest engineer who never rushes a release. Last week he gave an useful talk about caching on mobile devices.",
    answer: "an / a",
    explanation:
      "Выбор a/an зависит от первого звука: honest [ɒ] → an, useful [j] → a.",
    fixes: [
      {
        wordIndex: 2,
        options: ["an", "the", "—"],
        answer: "an",
        explanation: "Буква h в honest немая, слово начинается с гласного звука → an."
      },
      {
        wordIndex: 14,
        options: ["a", "the", "—"],
        answer: "a",
        explanation: "Useful начинается с согласного звука [j] → артикль a."
      }
    ]
  },
  {
    id: "pr-dprep-1",
    topicId: "prep-dependent",
    type: "proofread",
    prompt:
      "Elena is responsible of the mobile layout and really good in debugging touch glitches. Because of her focus, the release shipped without a single crash.",
    answer: "for / at",
    explanation:
      "Устойчивые предлоги: responsible for и good at.",
    fixes: [
      {
        wordIndex: 3,
        options: ["for", "to", "at"],
        answer: "for",
        explanation: "Устойчивое управление: responsible for something."
      },
      {
        wordIndex: 10,
        options: ["at", "on", "with"],
        answer: "at",
        explanation: "Устойчивое управление: good at (doing) something."
      }
    ]
  },
  {
    id: "pr-ger-1",
    topicId: "gerund-infinitive",
    type: "proofread",
    prompt:
      "I'm looking forward to see the final render tonight. I avoided rush the lighting setup, and the extra hour paid off.",
    answer: "seeing / rushing",
    explanation:
      "После look forward to и глагола avoid всегда ставится герундий (V-ing).",
    fixes: [
      {
        wordIndex: 4,
        options: ["seeing", "saw", "seen"],
        answer: "seeing",
        explanation: "В «look forward to» слово to — предлог, далее идёт V-ing (seeing)."
      },
      {
        wordIndex: 11,
        options: ["rushing", "to rush", "rushed"],
        answer: "rushing",
        explanation: "После глагола avoid используется герундий (rushing)."
      }
    ]
  },
  {
    id: "pr-link-1",
    topicId: "linking-concession",
    type: "proofread",
    prompt:
      "Although the heavy snow, all trains ran on schedule this morning. Despite the trip took longer than usual, I finished two chapters on the way.",
    answer: "Despite / Although",
    explanation:
      "Перед существительным ставится Despite; перед полным придаточным — Although.",
    fixes: [
      {
        wordIndex: 0,
        options: ["Despite", "Even though", "Whereas"],
        answer: "Despite",
        explanation: "Перед именной группой (the heavy snow) нужен предлог Despite."
      },
      {
        wordIndex: 11,
        options: ["Although", "In spite of", "Because of"],
        answer: "Although",
        explanation: "Перед полным предложением (the trip took...) нужен союз Although."
      }
    ]
  },
  {
    id: "pr-pas-1",
    topicId: "passive-tenses",
    type: "proofread",
    prompt:
      "The first prototype was build over a quiet weekend. Since then, the layout has been polish twice based on daily mobile use.",
    answer: "built / polished",
    explanation:
      "В пассивном залоге после be / has been всегда используется третья форма глагола (V3).",
    fixes: [
      {
        wordIndex: 4,
        options: ["built", "building", "builds"],
        answer: "built",
        explanation: "Past Simple Passive: was + V3 (built)."
      },
      {
        wordIndex: 15,
        options: ["polished", "polishing", "polishes"],
        answer: "polished",
        explanation: "Present Perfect Passive: has been + V3 (polished)."
      }
    ]
  },
  {
    id: "pr-agr-1",
    topicId: "agreement-subject-verb",
    type: "proofread",
    prompt:
      "Each of the new plugins have a minimal toolbar. Meanwhile, a large number of users has already switched to the compact mobile view.",
    answer: "has / have",
    explanation:
      "«Each of + plural» согласуется с ед. числом (has), а «a number of + plural» — со множественным (have).",
    fixes: [
      {
        wordIndex: 5,
        options: ["has", "were", "are"],
        answer: "has",
        explanation: "После «Each of + plural» сказуемое ставится в ед. числе (has)."
      },
      {
        wordIndex: 15,
        options: ["have", "is", "was"],
        answer: "have",
        explanation: "«A number of + plural» («много пользователей») требует мн. числа (have)."
      }
    ]
  }
];