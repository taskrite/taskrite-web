export type EmojiItem = {
  emoji: string;
  name: string;
  keywords: string;
};

export type EmojiCategory = {
  key: string;
  label: string;
  icon: string;
  items: EmojiItem[];
};

const items = (entries: Array<[string, string, string]>): EmojiItem[] =>
  entries.map(([emoji, name, keywords]) => ({ emoji, name, keywords }));

export const CHAT_EMOJI_CATEGORIES: EmojiCategory[] = [
  { key: 'recent', label: 'Recent', icon: '\u{1F552}', items: [] },
  {
    key: 'smileys',
    label: 'Smileys',
    icon: '\u{1F604}',
    items: items([
      ['\u{1F600}', 'grinning face', 'smile happy'],
      ['\u{1F603}', 'smiling face', 'smile happy'],
      ['\u{1F604}', 'big smile', 'smile laugh'],
      ['\u{1F601}', 'beaming face', 'smile grin'],
      ['\u{1F606}', 'laughing', 'laugh'],
      ['\u{1F602}', 'tears of joy', 'laugh funny'],
      ['\u{1F642}', 'slightly smiling', 'smile'],
      ['\u{1F60A}', 'blush smile', 'smile'],
      ['\u{1F60D}', 'heart eyes', 'love heart'],
      ['\u{1F618}', 'kiss', 'love'],
      ['\u{1F914}', 'thinking', 'think'],
      ['\u{1F609}', 'wink', 'wink'],
      ['\u{1F60E}', 'cool', 'sunglasses'],
      ['\u{1F622}', 'crying', 'sad'],
      ['\u{1F62E}', 'surprised', 'wow'],
      ['\u{1F621}', 'angry', 'mad'],
    ]),
  },
  {
    key: 'people',
    label: 'People',
    icon: '\u{1F44D}',
    items: items([
      ['\u{1F44D}', 'thumbs up', 'like approve'],
      ['\u{1F44E}', 'thumbs down', 'dislike'],
      ['\u{1F44F}', 'clapping', 'applause'],
      ['\u{1F64C}', 'raised hands', 'celebrate'],
      ['\u{1F64F}', 'folded hands', 'thanks pray'],
      ['\u{1F91D}', 'handshake', 'deal'],
      ['\u{1F4AA}', 'flexed biceps', 'strong'],
      ['\u{1F44B}', 'waving hand', 'hello'],
      ['\u{1F91F}', 'love you gesture', 'love'],
      ['\u{1F9D1}\u200D\u{1F4BB}', 'technologist', 'developer code'],
      ['\u{1F9D1}\u200D\u{1F680}', 'astronaut', 'launch'],
      ['\u{1F9D1}\u200D\u{1F3A8}', 'artist', 'design'],
    ]),
  },
  {
    key: 'animals',
    label: 'Animals',
    icon: '\u{1F43E}',
    items: items([
      ['\u{1F436}', 'dog', 'animal'],
      ['\u{1F431}', 'cat', 'animal'],
      ['\u{1F981}', 'lion', 'animal'],
      ['\u{1F42F}', 'tiger', 'animal'],
      ['\u{1F98A}', 'fox', 'animal'],
      ['\u{1F43C}', 'panda', 'animal'],
      ['\u{1F428}', 'koala', 'animal'],
      ['\u{1F438}', 'frog', 'animal'],
      ['\u{1F419}', 'octopus', 'animal'],
      ['\u{1F98B}', 'butterfly', 'animal'],
      ['\u{1F41D}', 'bee', 'animal'],
      ['\u{1F984}', 'unicorn', 'animal'],
    ]),
  },
  {
    key: 'food',
    label: 'Food',
    icon: '\u{1F354}',
    items: items([
      ['\u{1F34E}', 'apple', 'food'],
      ['\u{1F34C}', 'banana', 'food'],
      ['\u{1F355}', 'pizza', 'food'],
      ['\u{1F354}', 'burger', 'food'],
      ['\u{1F32E}', 'taco', 'food'],
      ['\u{1F363}', 'sushi', 'food'],
      ['\u{1F370}', 'cake', 'food party'],
      ['\u{2615}', 'coffee', 'drink'],
      ['\u{1F37A}', 'beer', 'drink'],
      ['\u{1F37D}\uFE0F', 'plate', 'food'],
    ]),
  },
  {
    key: 'activities',
    label: 'Activities',
    icon: '\u{26BD}',
    items: items([
      ['\u{26BD}', 'soccer', 'sport'],
      ['\u{1F3C0}', 'basketball', 'sport'],
      ['\u{1F3C6}', 'trophy', 'win'],
      ['\u{1F3AF}', 'bullseye', 'target'],
      ['\u{1F3AE}', 'video game', 'game'],
      ['\u{1F3B2}', 'dice', 'game'],
      ['\u{1F3B5}', 'music', 'song'],
      ['\u{1F3A8}', 'art', 'design'],
      ['\u{1F389}', 'party popper', 'party celebrate'],
      ['\u{1F38A}', 'confetti', 'party'],
    ]),
  },
  {
    key: 'travel',
    label: 'Travel',
    icon: '\u{1F680}',
    items: items([
      ['\u{1F680}', 'rocket', 'launch'],
      ['\u{2708}\uFE0F', 'airplane', 'travel'],
      ['\u{1F697}', 'car', 'travel'],
      ['\u{1F684}', 'train', 'travel'],
      ['\u{1F6B2}', 'bicycle', 'travel'],
      ['\u{1F3D5}\uFE0F', 'camping', 'travel'],
      ['\u{1F3D6}\uFE0F', 'beach', 'travel'],
      ['\u{1F5FA}\uFE0F', 'map', 'travel'],
      ['\u{1F30D}', 'earth', 'world'],
      ['\u{1F303}', 'night city', 'city'],
    ]),
  },
  {
    key: 'objects',
    label: 'Objects',
    icon: '\u{1F4A1}',
    items: items([
      ['\u{1F4A1}', 'light bulb', 'idea'],
      ['\u{1F4CC}', 'pushpin', 'pin'],
      ['\u{1F4CE}', 'paperclip', 'attach'],
      ['\u{1F4C4}', 'document', 'file'],
      ['\u{1F4C8}', 'chart increasing', 'metrics'],
      ['\u{1F4BB}', 'laptop', 'computer'],
      ['\u{2328}\uFE0F', 'keyboard', 'type'],
      ['\u{1F527}', 'wrench', 'tool'],
      ['\u{1F512}', 'lock', 'secure'],
      ['\u{1F50D}', 'search', 'find'],
      ['\u{1F4E6}', 'package', 'ship'],
      ['\u{23F0}', 'alarm', 'time'],
    ]),
  },
  {
    key: 'symbols',
    label: 'Symbols',
    icon: '\u2705',
    items: items([
      ['\u2705', 'check mark', 'check done'],
      ['\u274C', 'cross mark', 'x cancel'],
      ['\u26A0\uFE0F', 'warning', 'alert'],
      ['\u{1F525}', 'fire', 'hot'],
      ['\u2B50', 'star', 'favorite'],
      ['\u2764\uFE0F', 'red heart', 'heart love'],
      ['\u{1F7E2}', 'green circle', 'status'],
      ['\u{1F534}', 'red circle', 'status'],
      ['\u{1F535}', 'blue circle', 'status'],
      ['\u{1F4AF}', 'hundred', '100'],
      ['\u{1F501}', 'repeat', 'sync'],
      ['\u{1F514}', 'bell', 'notify'],
    ]),
  },
  {
    key: 'flags',
    label: 'Flags',
    icon: '\u{1F3F3}\uFE0F',
    items: items([
      ['\u{1F1F9}\u{1F1F7}', 'Turkey flag', 'flag tr'],
      ['\u{1F1FA}\u{1F1F8}', 'United States flag', 'flag us'],
      ['\u{1F1EC}\u{1F1E7}', 'United Kingdom flag', 'flag uk'],
      ['\u{1F1E9}\u{1F1EA}', 'Germany flag', 'flag de'],
      ['\u{1F1EB}\u{1F1F7}', 'France flag', 'flag fr'],
      ['\u{1F1EA}\u{1F1FA}', 'European Union flag', 'flag eu'],
      ['\u{1F3C1}', 'checkered flag', 'finish'],
      ['\u{1F6A9}', 'triangular flag', 'flag'],
    ]),
  },
];
