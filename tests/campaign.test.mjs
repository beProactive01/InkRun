import test from 'node:test'
import assert from 'node:assert/strict'
import { CHAPTERS, defaultState, getCurrentChapter, damCleared } from '../progression.js'

test('each campaign waits for the dam even when the pilot has a lifetime kill', () => {
  const state = { ...defaultState(), bossKills: 3, campaignDamCleared: false }
  for (const chapter of CHAPTERS) {
    assert.equal(getCurrentChapter(state).id, chapter.id)
    if (chapter.id === 5) {
      state.campaignDamCleared = true
    } else {
      state.relaysCleared.push(chapter.relay)
      assert.equal(getCurrentChapter(state).id, chapter.id)
      state.subBossesCleared.push(chapter.subBoss)
    }
  }
  assert.equal(getCurrentChapter(state).id, 9)
  assert.equal(damCleared({bossKills: 1}), true)
  assert.equal(damCleared({bossKills: 0}), false)
})
