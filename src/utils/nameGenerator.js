// Name generator for online multiplayer mode
const adjectives = [
  '快乐的', '聪明的', '勇敢的', '神秘的', '友好的', '酷炫的', '神奇的', '迅速的',
  '冷静的', '热情的', '灵活的', '强大的', '幸运的', '机智的', '顽皮的', '温柔的'
];

const nouns = [
  '玩家', '挑战者', '胜利者', '探险家', '英雄', '战士', '法师', '忍者',
  '骑士', '游侠', '学者', '大师', '新手', '专家', '王者', '传奇'
];

const englishAdjectives = [
  'Happy', 'Smart', 'Brave', 'Mystery', 'Friendly', 'Cool', 'Magic', 'Swift',
  'Calm', 'Passionate', 'Agile', 'Power', 'Lucky', 'Witty', 'Playful', 'Gentle'
];

const englishNouns = [
  'Player', 'Challenger', 'Winner', 'Explorer', 'Hero', 'Warrior', 'Wizard', 'Ninja',
  'Knight', 'Ranger', 'Scholar', 'Master', 'Beginner', 'Expert', 'King', 'Legend'
];

const generateRandomName = (useChinese = true) => {
  const isChinese = useChinese || Math.random() > 0.5;
  
  if (isChinese) {
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const number = Math.floor(Math.random() * 999) + 1;
    return `${adj}${noun}${number}`;
  } else {
    const adj = englishAdjectives[Math.floor(Math.random() * englishAdjectives.length)];
    const noun = englishNouns[Math.floor(Math.random() * englishNouns.length)];
    const number = Math.floor(Math.random() * 999) + 1;
    return `${adj}${noun}${number}`;
  }
};

const generateShortName = () => {
  const prefixes = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  const suffixes = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'X', 'Y', 'Z'];
  
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const suffix1 = suffixes[Math.floor(Math.random() * suffixes.length)];
  const suffix2 = suffixes[Math.floor(Math.random() * suffixes.length)];
  
  return `Player${prefix}${suffix1}${suffix2}`;
};

// Function to check if a name is already taken by other players
const isNameTaken = (name, players, currentSocketId) => {
  return Object.values(players).some(player => 
    player.name === name && player.id !== currentSocketId
  );
};

// Generate a unique name that's not already taken
const generateUniqueName = (players, currentSocketId, maxAttempts = 10) => {
  for (let i = 0; i < maxAttempts; i++) {
    const name = generateRandomName();
    if (!isNameTaken(name, players, currentSocketId)) {
      return name;
    }
  }
  
  // Fallback to short name format
  for (let i = 0; i < maxAttempts; i++) {
    const name = generateShortName();
    if (!isNameTaken(name, players, currentSocketId)) {
      return name;
    }
  }
  
  // Last resort - use timestamp
  return `Player${Date.now() % 10000}`;
};

export {
  generateRandomName,
  generateShortName,
  generateUniqueName,
  isNameTaken
};