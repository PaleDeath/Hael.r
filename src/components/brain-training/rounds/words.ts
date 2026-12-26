/** Words to unscramble, by length, each with every other common word its letters can make. */
export const SCRAMBLES: Record<number, string[]> = {
  4: ['calm clam', 'kind', 'hope', 'moon mono', 'walk', 'home', 'warm', 'lake leak kale', 'milk', 'door odor', 'gold', 'bird drib', 'book', 'leaf flea', 'ship hips', 'wind', 'jump', 'desk'],
  5: ['river', 'smile miles limes slime', 'bread beard bared debar', 'light', 'music', 'plant', 'cloud could', 'happy', 'house', 'green genre', 'quiet quite', 'stone notes onset tones', 'dream armed', 'laugh', 'night thing', 'chair', 'piano', 'sugar', 'water', 'beach'],
  6: ['garden danger gander ranged', 'gentle', 'window', 'simple', 'friend finder', 'breath bather', 'winter', 'orange', 'silver sliver livers', 'bridge', 'summer', 'listen silent enlist tinsel inlets', 'candle lanced', 'forest foster softer', 'pocket', 'yellow', 'market'],
  7: ['morning', 'balance', 'kitchen thicken', 'freedom', 'rainbow', 'journey', 'patient', 'village', 'evening', 'picture', 'holiday', 'blanket', 'outside tedious', 'courage', 'curious', 'weather whereat wreathe'],
  8: ['sunlight', 'mountain', 'sandwich', 'question', 'birthday', 'calendar', 'notebook', 'umbrella', 'elephant', 'remember', 'together', 'keyboard', 'hospital', 'daylight'],
};

/** [word, means the same]. Wrong options come from the same list, so pairs in one list must not overlap in meaning. */
export const SYNONYMS: [string, string][][] = [
  [
    ['big', 'large'], ['happy', 'glad'], ['quick', 'fast'], ['begin', 'start'], ['quiet', 'silent'], ['tired', 'weary'],
    ['easy', 'simple'], ['cold', 'chilly'], ['brave', 'fearless'], ['end', 'finish'], ['smart', 'clever'], ['hard', 'difficult'],
    ['shut', 'close'], ['buy', 'purchase'], ['angry', 'furious'], ['wet', 'damp'], ['shout', 'yell'], ['present', 'gift'],
  ],
  [
    ['ancient', 'old'], ['rare', 'uncommon'], ['fix', 'repair'], ['hide', 'conceal'], ['help', 'assist'], ['strange', 'odd'],
    ['gather', 'collect'], ['trip', 'journey'], ['empty', 'vacant'], ['choose', 'select'], ['rich', 'wealthy'],
    ['honest', 'truthful'], ['careful', 'cautious'], ['danger', 'peril'], ['answer', 'reply'], ['mend a quarrel', 'reconcile'],
    ['mistake', 'error'], ['permit', 'allow'],
  ],
  [
    ['brief', 'concise'], ['abundant', 'plentiful'], ['eager', 'keen'], ['reluctant', 'unwilling'], ['futile', 'pointless'],
    ['placid', 'serene'], ['meticulous', 'thorough'], ['tenacious', 'persistent'], ['novel', 'new'], ['benevolent', 'kindly'],
    ['obsolete', 'outdated'], ['arduous', 'strenuous'], ['candid', 'frank'], ['scarce', 'sparse'], ['vivid', 'bright'],
    ['hinder', 'obstruct'], ['inevitable', 'unavoidable'], ['ambiguous', 'unclear'],
  ],
];

export interface Passage {
  title: string;
  text: string;
  /** Question, right answer, three wrong ones */
  asks: [string, string, string[]][];
}

export const PASSAGES: Passage[][] = [
  [
    {
      title: 'Moving a little',
      text: 'When you exercise often, your heart gets stronger and moves blood with less effort. Many people also sleep better and feel in a better mood. It does not have to be hard work. A walk of thirty minutes a day makes a difference. What matters most is choosing something you enjoy, because that is what you will keep doing.',
      asks: [
        ['How long a daily walk does it mention?', 'Thirty minutes', ['Ten minutes', 'Forty-five minutes', 'One hour']],
        ['What does it say matters most?', 'Choosing something you enjoy', ['Going every morning', 'Working hard', 'Having company']],
      ],
    },
    {
      title: 'From egg to wings',
      text: 'A butterfly begins as a tiny egg on a leaf. A caterpillar hatches and eats until it is many times its first size. Then it forms a chrysalis, a hard case that hangs from a twig. Inside, its body is rebuilt. When it comes out, its wings are soft and wet, and it has to wait for them to dry before it can fly.',
      asks: [
        ['What comes straight before the butterfly?', 'The chrysalis', ['The egg', 'The caterpillar', 'The leaf']],
        ['Why can’t it fly at once?', 'Its wings are still wet', ['It is too heavy', 'It is hungry', 'It is too cold']],
      ],
    },
    {
      title: 'The kettle',
      text: 'Mira’s kettle had stopped working on Monday, so she boiled water in a pan all week. On Friday her neighbour knocked with a box. He had bought a new kettle in the sale and thought she might like his old one. It was green and slightly dented. She liked it more than the one that broke.',
      asks: [
        ['Which day did the neighbour come?', 'Friday', ['Monday', 'Wednesday', 'Sunday']],
        ['What was the kettle like?', 'Green, with a dent', ['Blue and new', 'Red, with a crack', 'Silver and small']],
      ],
    },
  ],
  [
    {
      title: 'Always reachable',
      text: 'Phones let us talk to almost anyone, at any hour, which keeps long-distance friendships alive and lets people do business across the world. The same thing wears people down. Many say the flow of messages is hard to switch off from. Some researchers also wonder whether we practise talking face to face less than we used to, though this is harder to measure.',
      asks: [
        ['What does it say is hard to measure?', 'Whether we practise talking in person less', ['How many messages we send', 'How many friends we have', 'How long calls last']],
        ['What benefit does it name?', 'Keeping long-distance friendships', ['Sleeping better', 'Remembering more', 'Spending less']],
      ],
    },
    {
      title: 'Why bridges have gaps',
      text: 'Steel and concrete grow slightly when they warm up and shrink when they cool. On a long bridge that small change adds up to many centimetres between winter and summer. Builders leave narrow gaps, covered by metal teeth that slide past each other, so the road can stretch without cracking. The thump you feel under the wheels as you drive on is one of these joints.',
      asks: [
        ['What are the metal teeth for?', 'Letting the road stretch safely', ['Slowing cars down', 'Draining rain', 'Holding up the cables']],
        ['When is the bridge longest?', 'In summer', ['In winter', 'At night', 'When it is empty']],
      ],
    },
    {
      title: 'The forgetting curve',
      text: 'In the 1880s Hermann Ebbinghaus learned lists of meaningless syllables and tested himself over days. He forgot most of a list within the first day, and then the loss slowed. He also found that going over the list again at spaced intervals took less effort each time. Spreading practice out is still one of the best-supported ideas in the study of learning.',
      asks: [
        ['When did he forget the most?', 'In the first day', ['After a week', 'After a month', 'At a steady rate']],
        ['What did he learn from?', 'Lists of meaningless syllables', ['Poems', 'Lists of dates', 'Pictures']],
      ],
    },
  ],
  [
    {
      title: 'Cheaper power, new problems',
      text: 'Solar and wind power were once far more expensive than coal or gas. Better technology and larger factories brought the price down, and in many places they are now among the cheapest ways to make electricity. The hard part has moved. The sun and wind do not follow demand, so grids need storage, longer cables and more flexible customers, and workers in older industries need a way into the new ones.',
      asks: [
        ['Why is storage needed?', 'Sun and wind do not follow demand', ['Coal is running out', 'Cables are too short', 'Prices keep rising']],
        ['What brought the price down?', 'Better technology and larger factories', ['Lower demand', 'Fewer workers', 'Cheaper land']],
      ],
    },
    {
      title: 'Testing a hunch',
      text: 'When we believe something, we tend to look for what agrees with it. In a well-known puzzle, people are told that the numbers 2, 4, 6 fit a rule and are asked to find the rule by proposing more triples. Most guess “even numbers going up” and test only triples like 8, 10, 12. All are accepted, so they feel sure. The actual rule was any three numbers that increase, which a single odd triple would have shown.',
      asks: [
        ['What was the actual rule?', 'Any three numbers going up', ['Even numbers going up', 'Numbers two apart', 'Numbers below twelve']],
        ['What mistake does it describe?', 'Testing only what agrees with your guess', ['Giving up too early', 'Adding wrongly', 'Trusting other people']],
      ],
    },
  ],
];
