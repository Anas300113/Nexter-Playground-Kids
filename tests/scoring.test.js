import test from 'node:test';
import assert from 'node:assert/strict';
import { BowlingScorecard } from '../src/input/scoring.js';

test('bowling strike game scores 300', () => {
  const card = new BowlingScorecard();
  for (let i = 0; i < 12; i++) card.roll(10);
  assert.equal(card.score(), 300);
});

test('bowling spare game scores 150', () => {
  const card = new BowlingScorecard();
  for (let i = 0; i < 21; i++) card.roll(i % 2 === 0 ? 5 : 5);
  assert.equal(card.score(), 150);
});

test('bowling open frame game scores pin sum', () => {
  const card = new BowlingScorecard();
  for (let i = 0; i < 20; i++) card.roll(i % 2 === 0 ? 3 : 4);
  assert.equal(card.score(), 70);
});

test('10th frame handles strike and spare bonuses', () => {
  const strikeCard = new BowlingScorecard();
  for (let i = 0; i < 9; i++) strikeCard.roll(10);
  strikeCard.roll(10); strikeCard.roll(7); strikeCard.roll(3);
  assert.equal(strikeCard.score(), 287);

  const spareCard = new BowlingScorecard();
  for (let i = 0; i < 9; i++) spareCard.roll(0);
  spareCard.roll(7); spareCard.roll(3); spareCard.roll(6);
  assert.equal(spareCard.score(), 16);
});
