-- One-time cleanup of the previously seeded starter quotes.
-- Matches exact quote text so any owner-added quote with different text is kept.
delete from quotes
where text in (
  'The happiness of your life depends upon the quality of your thoughts.',
  'Waste no more time arguing about what a good man should be. Be one.',
  'We suffer more often in imagination than in reality.',
  'It is not that we have a short time to live, but that we waste a lot of it.',
  'Men are disturbed not by things, but by the views which they take of things.',
  'No man is free who is not master of himself.',
  'Nature does not hurry, yet everything is accomplished.',
  'A journey of a thousand miles begins with a single step.',
  'The present moment is the only moment available to us, and it is the door to all moments.',
  'Breathing in, I calm body and mind. Breathing out, I smile.',
  'You can''t stop the waves, but you can learn to surf.',
  'Meditation is not about getting anywhere else. It is about being where you are.',
  'Muddy water is best cleared by leaving it alone.',
  'Yesterday I was clever, so I wanted to change the world. Today I am wise, so I am changing myself.',
  'The wound is the place where the Light enters you.'
);

delete from app_settings
where key = 'quotes_seeded';
