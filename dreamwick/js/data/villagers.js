/** Who sleeps where, and whose nightmare is whose. Add a villager here first, then a district that names them. */
export const VILLAGERS = {
  orrin: {
    name: 'Orrin', trade: 'the Woodcutter', look: { robe: 0x7a4a3a, skin: 0xe0b090, cap: 0x3f7a8c, beard: 0xd8cfe8 },
    asleep: ['Through the pane: Orrin the Woodcutter, asleep with his jaw clenched.', 'Black smoke pours from his chimney and drifts north, into the trees.'],
    wake: [
      ['Orrin', 'Nyx? You are still up. Of course you are. You always are.'],
      ['Orrin', 'I dreamt the forest had eyes, and every one of them knew my name. Then a small light came walking through the dark.'],
      ['Orrin', 'I remember the hour it started. The bell tower was humming. Not ringing: humming, like a mother over a cradle.'],
      ['Orrin', 'And the moon leaned down to listen. Have you looked at it, Nyx? In sixty years I never once saw it smile.'],
      ['Orrin', 'Take this. I had it in my fist when I woke. It is a step from the dream. It still wants to be walked.'],
    ],
    after: [['Orrin', 'The trees have shut their eyes. Mine are staying open. Go and look after the others.']],
  },
  mirabel: {
    name: 'Mirabel', trade: 'the Widow', look: { robe: 0x4a2f6b, skin: 0xe6c0b0, cap: 0x9a3f6b },
    asleep: ['Mirabel sits upright in bed, asleep, setting an invisible table for twelve.', 'Her smoke bends east, toward a house that was never there before.'],
  },
  bram: {
    name: 'Bram', trade: 'the Fisherman', look: { robe: 0x2f5a7a, skin: 0xc99a80, cap: 0xc9a04a, beard: 0xa0a0c0 },
    asleep: ['Bram is asleep in a wet coat. The floorboards beneath him are dripping upward.', 'His smoke rolls southwest. It smells of salt. The sea is ninety miles away.'],
  },
};
