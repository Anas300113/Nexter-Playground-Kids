const STEPS = {
  puppy: [
    ['🐶', 'Meet your puppy', 'Move left and right to guide your friend.'],
    ['🐾', 'Reach and bounce', 'Wave your hands or jump to bounce balloons.'],
    ['🎈', 'Keep the fun going', 'Catch balloons before they reach the grass.'],
  ],
  fruits: [
    ['🍉', 'Watch the fruit', 'Fruit flies up from the bottom of the screen.'],
    ['👐', 'Make a clear swipe', 'Move either hand across a fruit to slice it.'],
    ['💣', 'Avoid the surprises', 'Leave the spiky bombs alone.'],
  ],
  pets: [
    ['🐹', 'Find a little friend', 'A pet pops up from one of the garden holes.'],
    ['🖐️', 'Reach gently', 'Move your hand over a pet to give it a pat.'],
    ['🌼', 'Look before you pat', 'Some garden visitors are prickly.'],
  ],
  cosmic: [
    ['🚀', 'Protect the ship', 'Lean side to side to move the glowing shield.'],
    ['🛡️', 'Meet the meteors', 'Guide the shield into falling space rocks.'],
    ['✨', 'Stay in the game', 'Keep moving and protect the reactor.'],
  ],
  'strike-lane': [
    ['🎳', 'Get ready', 'Stand comfortably with your bowling hand by your hip.'],
    ['↙️', 'Swing smoothly', 'Move your arm back, then forward like rolling a ball.'],
    ['⭐', 'Watch the lane', 'Try a steady swing and see how many pins fall.'],
  ],
  'beat-hopper': [
    ['🎵', 'Find the beat', 'The runner moves forward automatically.'],
    ['🦘', 'Jump to the rhythm', 'Use a real jump or press Space to hop.'],
    ['🌟', 'Keep going', 'Land safely and look ahead for the next obstacle.'],
  ],
};

export function getOnboardingSteps(gameId) {
  return STEPS[gameId] || STEPS.puppy;
}

export function hasSeenOnboarding(gameId, storage = globalThis.localStorage) {
  return storage.getItem(`motion-onboarding:${gameId}`) === 'seen';
}

export function markOnboardingSeen(gameId, storage = globalThis.localStorage) {
  storage.setItem(`motion-onboarding:${gameId}`, 'seen');
}
