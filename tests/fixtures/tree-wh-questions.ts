// Synthetic sentences run through the bundled Stanza and Charniak constituency workers.
// These are parser inputs for the adapter, never reference analyses.
export const whQuestions = [
  [
    "Who are you",
    "(S1 (SBARQ (WHNP (WP Who)) (VP (VBP are) (NP (PRP you)))))",
    "(S1 (SBAR (WHNP (WP Who)) (S (VP (AUX are) (NP (PRP you))))))",
  ],
  [
    "Who are you?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (SQ (VBP are) (NP (PRP you)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX are) (NP (PRP you))) (. ?)))",
  ],
  [
    "who are you",
    "(S1 (SBAR (WHNP (WP who)) (S (VP (VBP are) (NP (PRP you))))))",
    "(S1 (SBAR (WHNP (WP who)) (S (VP (AUX are) (NP (PRP you))))))",
  ],
  [
    "Who am I?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (SQ (VBP am) (NP (PRP I)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX am) (NP (PRP I))) (. ?)))",
  ],
  [
    "Who is she?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBZ is) (NP (PRP she))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (NP (PRP she))) (. ?)))",
  ],
  [
    "What is this?",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (VBZ is) (NP (DT this))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (AUX is) (NP (DT this))) (. ?)))",
  ],
  [
    "What is your name?",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (VBZ is) (NP (PRP$ your) (NN name))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (VP (AUX is) (NP (PRP$ your) (NN name)))) (. ?)))",
  ],
  [
    "Who is happy?",
    "(S1 (SBARQ (WHNP (WP Who)) (VP (VBZ is) (ADJP (JJ happy))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (ADJP (JJ happy))) (. ?)))",
  ],
  [
    "Who is a doctor?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBZ is) (NP (DT a) (NN doctor)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SINV (AUX is) (NP (DT a) (NN doctor))) (. ?)))",
  ],
  [
    "Who is here?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (SQ (VBZ is) (ADVP (RB here)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (NP (RB here))) (. ?)))",
  ],
  [
    "Who likes you?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBZ likes) (NP (PRP you)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBZ likes) (NP (PRP you)))) (. ?)))",
  ],
  [
    "Who is running?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBZ is) (VP (VBG running)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (AUX is) (VP (VBG running)))) (. ?)))",
  ],
  [
    "Who are you talking to?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBP are) (NP (PRP you)) (VP (VBG talking) (PP (IN to)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX are) (NP (PRP you)) (VP (VBG talking) (S (VP (TO to))))) (. ?)))",
  ],
  [
    "What are you doing?",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (VBP are) (NP (PRP you)) (VP (VBG doing))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (AUX are) (NP (PRP you)) (VP (VBG doing))) (. ?)))",
  ],
  [
    "Who did you see?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBD did) (NP (PRP you)) (VP (VB see))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX did) (NP (PRP you)) (VP (VB see))) (. ?)))",
  ],
  [
    "Where are you?",
    "(S1 (SBARQ (WHADVP (WRB Where)) (SQ (VBP are) (NP (PRP you))) (. ?)))",
    "(S1 (SBARQ (WHADVP (WRB Where)) (SQ (AUX are) (NP (PRP you))) (. ?)))",
  ],
  [
    "How are you?",
    "(S1 (SBARQ (WHADVP (WRB How)) (SQ (VBP are) (NP (PRP you))) (. ?)))",
    "(S1 (SBARQ (WHADVP (WRB How)) (SQ (AUX are) (NP (PRP you))) (. ?)))",
  ],
  [
    "I wonder who you are.",
    "(S1 (S (NP (PRP I)) (VP (VBP wonder) (SBAR (WHNP (WP who)) (S (NP (PRP you)) (VP (VBP are))))) (. .)))",
    "(S1 (S (NP (PRP I)) (VP (VBP wonder) (SBAR (WHNP (WP who)) (S (NP (PRP you)) (VP (AUX are))))) (. .)))",
  ],
  [
    "Are you happy?",
    "(S1 (SQ (VBP Are) (NP (PRP you)) (ADJP (JJ happy)) (. ?)))",
    "(S1 (SQ (AUX Are) (NP (PRP you)) (ADJP (JJ happy)) (. ?)))",
  ],
  [
    "Who is John?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBZ is) (NP (NNP John))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (NP (NNP John))) (. ?)))",
  ],
  [
    "Who are they?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (SQ (VBP are) (NP (PRP they)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX are) (NP (PRP they))) (. ?)))",
  ],
  [
    "Who were you?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBD were) (NP (PRP you))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX were) (NP (PRP you))) (. ?)))",
  ],
  [
    "What are they?",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (SQ (VBP are) (NP (PRP they)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (AUX are) (NP (PRP they))) (. ?)))",
  ],
  [
    "Who are the students?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBP are) (NP (DT the) (NNS students)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (AUX are) (NP (DT the) (NNS students)))) (. ?)))",
  ],
  [
    "Who are you really?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBP are) (NP (PRP you)) (ADVP (RB really))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX are) (NP (PRP you)) (ADJP (RB really))) (. ?)))",
  ],
  [
    "Who is it?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBZ is) (NP (PRP it))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (NP (PRP it))) (. ?)))",
  ],
  [
    "Who are you looking for?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VBP are) (NP (PRP you)) (VP (VBG looking) (PP (IN for)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX are) (NP (PRP you)) (VP (VBG looking) (PP (IN for)))) (. ?)))",
  ],
  [
    "Who is the teacher?",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (VP (VBZ is) (NP (DT the) (NN teacher)))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP Who)) (SQ (AUX is) (NP (DT the) (NN teacher))) (. ?)))",
  ],
  [
    "What is he like?",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (VBZ is) (NP (PRP he)) (VP (VB like))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What)) (SQ (AUX is) (NP (PRP he)) (ADJP (IN like))) (. ?)))",
  ],
  [
    "What time is it?",
    "(S1 (SBARQ (WHNP (WDT What) (NN time)) (SQ (VBZ is) (NP (PRP it))) (. ?)))",
    "(S1 (SBARQ (WHNP (WP What) (NN time)) (SQ (AUX is) (NP (PRP it))) (. ?)))",
  ],
] as const;
