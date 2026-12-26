// The night's five orders: who is hungry, what grows where, and what they say afterwards.

const ricePaddySpot = (level, angle) => {
  const radius = terraceRadius(level, angle) - 0.55;
  return { x: TERRACE_HILL.x + Math.cos(angle) * radius, z: TERRACE_HILL.z + Math.sin(angle) * radius };
};

const ORDERS = [
  {
    id: 'squid',
    dish: 'Ember Squid Skewers',
    ingredient: 'glow squid',
    ingredientColor: '#ff8fa3',
    source: 'harbor',
    pickups: [{ x: -22, z: 242 }, { x: -22, z: 260 }, { x: 6, z: 246 }],
    recipe: 'flip',
    customer: { name: 'Granny Fern', species: 'goat', coat: '#5e9c4a', hat: '#e3b04f', x: 110, z: 57.5, yaw: 2.6, place: 'terraces' },
    request: 'The paddies are planted and my knees are not. Something smoky, please!',
    praise: ['Smoky, sweet, still crackling. I feel sixty again!', 'Good char, dear. A little cool, but good.', 'Well... the goats next door will enjoy it.'],
  },
  {
    id: 'rice',
    dish: 'Lantern Rice Balls',
    ingredient: 'mirror rice',
    ingredientColor: '#d9f27a',
    source: 'terraces',
    pickups: [ricePaddySpot(1, -1.36), ricePaddySpot(3, -1.82), ricePaddySpot(5, -1.24)],
    recipe: 'shape',
    customer: { name: 'Pip the Carpenter', species: 'redPanda', coat: '#2f6f8f', hat: '#ffd166', x: 166.5, z: -69, yaw: -1.7, place: 'bamboo' },
    request: 'The moon tower needs one more knot. I need three rice balls.',
    praise: ['Round as my paper moon! Take my best tip.', 'Lumpy, like my first birdhouse. I liked that birdhouse.', 'I will use this one as a doorstop. Fondly.'],
  },
  {
    id: 'bamboo',
    dish: 'Crackle Bamboo Dumplings',
    ingredient: 'midnight shoots',
    ingredientColor: '#8ff0b0',
    source: 'bamboo',
    pickups: [{ x: 178, z: -62 }, { x: 153, z: -61 }, { x: 171, z: -96 }],
    recipe: 'fry',
    customer: { name: 'Madam Yuzu', species: 'capybara', coat: '#c8402f', hat: '#ffe08a', x: -155.5, z: 89.5, yaw: 2.9, place: 'onsen' },
    request: 'Forty guests, one bathhouse, zero snacks. Hurry, little chef!',
    praise: ['That crunch! The whole bathhouse went quiet.', 'Warm heart, soft bottom. We have all been there.', 'My guests are... very polite people.'],
  },
  {
    id: 'egg',
    dish: 'Spring Egg Noodles',
    ingredient: 'steam eggs',
    ingredientColor: '#ffe9a8',
    source: 'onsen',
    pickups: [{ x: -177.2, z: 104.5 }, { x: -166.4, z: 112 }, { x: -144.6, z: 111.4 }],
    recipe: 'simmer',
    customer: { name: 'Captain Brine', species: 'otter', coat: '#3a4f9a', hat: '#ffffff', x: -17, z: 218, yaw: 3.4, place: 'harbor' },
    request: 'Last boat is in and the crew is singing about soup. Badly. Save us.',
    praise: ['A yolk like the setting sun. The crew is singing in tune!', 'Hot soup beats a cold sea. Fair winds, pup.', 'I have eaten nets with more flavour. I ate it all, mind.'],
  },
  {
    id: 'stew',
    dish: 'Starlight Hot Pot',
    ingredient: 'island treasures',
    ingredientColor: '#ffd166',
    source: 'harbor',
    pickups: [{ x: 6, z: 247, label: 'silver kelp', place: 'harbor' }, { x: 101, z: 58, label: 'star pepper', place: 'terraces' }, { x: 170.5, z: -58, label: 'moon mushroom', place: 'bamboo' }],
    recipe: 'feast',
    customer: { name: 'Keeper Hoot', species: 'owl', coat: '#46619e', hat: '#ff8a5c', x: 15.5, z: -88.6, yaw: 0.2, place: 'lighthouse' },
    request: 'The lamp has been dark since the oil ran out. Perhaps a warm supper would light something.',
    praise: ['It tastes like the whole island. Look up, little one!', 'Every corner of home in one bowl. Now, look up!', 'A brave stew. The lamp likes it more than I do. Look up!'],
  },
];
