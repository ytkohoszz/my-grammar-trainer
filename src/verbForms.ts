export interface VerbForms {
  v1: string;
  v2: string;
  v3: string;
  ving: string;
  v3s: string;
}

// V1 V2 V3 V-ing 3rd-person-singular
const VERB_ROWS = `
be was been being is
have had had having has
do did done doing does
say said said saying says
go went gone going goes
get got got getting gets
make made made making makes
know knew known knowing knows
think thought thought thinking thinks
take took taken taking takes
see saw seen seeing sees
come came come coming comes
give gave given giving gives
find found found finding finds
tell told told telling tells
become became become becoming becomes
leave left left leaving leaves
feel felt felt feeling feels
put put put putting puts
bring brought brought bringing brings
begin began begun beginning begins
keep kept kept keeping keeps
hold held held holding holds
write wrote written writing writes
stand stood stood standing stands
hear heard heard hearing hears
let let let letting lets
mean meant meant meaning means
set set set setting sets
meet met met meeting meets
run ran run running runs
pay paid paid paying pays
sit sat sat sitting sits
speak spoke spoken speaking speaks
lead led led leading leads
read read read reading reads
grow grew grown growing grows
lose lost lost losing loses
fall fell fallen falling falls
send sent sent sending sends
build built built building builds
understand understood understood understanding understands
draw drew drawn drawing draws
break broke broken breaking breaks
spend spent spent spending spends
cut cut cut cutting cuts
rise rose risen rising rises
drive drove driven driving drives
buy bought bought buying buys
wear wore worn wearing wears
choose chose chosen choosing chooses
eat ate eaten eating eats
drink drank drunk drinking drinks
forget forgot forgotten forgetting forgets
sing sang sung singing sings
win won won winning wins
fly flew flown flying flies
throw threw thrown throwing throws
teach taught taught teaching teaches
catch caught caught catching catches
fight fought fought fighting fights
sell sold sold selling sells
show showed shown showing shows
hide hid hidden hiding hides
steal stole stolen stealing steals
wake woke woken waking wakes
swim swam swum swimming swims
shake shook shaken shaking shakes
lie lay lain lying lies
lay laid laid laying lays
hang hung hung hanging hangs
tear tore torn tearing tears
sleep slept slept sleeping sleeps
forgive forgave forgiven forgiving forgives
use used used using uses
work worked worked working works
call called called calling calls
try tried tried trying tries
ask asked asked asking asks
need needed needed needing needs
want wanted wanted wanting wants
look looked looked looking looks
help helped helped helping helps
start started started starting starts
live lived lived living lives
love loved loved loving loves
move moved moved moving moves
play played played playing plays
change changed changed changing changes
happen happened happened happening happens
stay stayed stayed staying stays
learn learned learned learning learns
`;

export const VERB_TABLE: VerbForms[] = VERB_ROWS.trim()
  .split("\n")
  .map((row) => {
    const [v1, v2, v3, ving, v3s] = row.trim().split(/\s+/);
    return { v1, v2, v3, ving, v3s };
  });

const BY_V2 = new Map<string, VerbForms>();
const BY_V3 = new Map<string, VerbForms>();
const BY_ANY = new Map<string, VerbForms>();

for (const verb of VERB_TABLE) {
  if (verb.v1 === "be" || verb.v1 === "have" || verb.v1 === "do") continue;
  if (verb.v2 !== verb.v1) BY_V2.set(verb.v2, verb);
  BY_V3.set(verb.v3, verb);
  for (const form of [verb.v1, verb.v2, verb.v3, verb.ving, verb.v3s]) {
    if (!BY_ANY.has(form)) BY_ANY.set(form, verb);
  }
}

export function findByPastSimple(word: string): VerbForms | undefined {
  return BY_V2.get(word.toLowerCase());
}

export function findByParticiple(word: string): VerbForms | undefined {
  return BY_V3.get(word.toLowerCase());
}

export function isKnownVerbForm(word: string): boolean {
  return BY_ANY.has(word.toLowerCase());
}

/** Three distinct wrong forms of the same verb for an answer given in `answerForm`. */
export function pickFormDistractors(
  verb: VerbForms,
  answerForm: string
): [string, string, string] | null {
  const answer = answerForm.toLowerCase();
  const pool: string[] = [];
  for (const form of [verb.v2, verb.v1, verb.ving, verb.v3, verb.v3s]) {
    if (form !== answer && !pool.includes(form)) pool.push(form);
  }
  return pool.length >= 3 ? [pool[0], pool[1], pool[2]] : null;
}
