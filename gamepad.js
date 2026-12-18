// Plug-and-Play Commercial Gamepad Driver (Xbox / DualSense / Switch Pro)
// Features exponential response curves, deadzone filtering, edge-triggered buttons & haptic rumble!

const DEAD = 0.14
function curve(v) {
  const a = Math.abs(v)
  if (a <= DEAD) return 0
  const n = (a - DEAD) / (1 - DEAD)
  return Math.sign(v) * n * n
}

export function createGamepadDriver() {
  let prevButtons = []
  let connectedName = ''

  window.addEventListener('gamepadconnected', e => {
    connectedName = e.gamepad?.id || 'GAMEPAD'
  })
  window.addEventListener('gamepaddisconnected', () => {
    connectedName = ''
    prevButtons = []
  })

  function getPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) return pads[i]
    }
    return null
  }

  function poll() {
    const p = getPad()
    if (!p) return null
    connectedName = p.id || 'GAMEPAD'
    const btn = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.45))
    const edge = i => btn(i) && !prevButtons[i]
    const out = {
      name: connectedName,
      moveX: curve(p.axes[0] || 0),
      moveY: curve(p.axes[1] || 0), // -1 forward, +1 backward
      lookX: curve(p.axes[2] || 0),
      lookY: curve(p.axes[3] || 0),
      fire: (p.buttons[7]?.value || 0) > 0.25,          // RT / R2
      ads: (p.buttons[6]?.value || 0) > 0.25,           // LT / L2
      boost: btn(5) || btn(10),                         // RB / R1 or L3
      ascend: btn(0),                                   // A / Cross
      descend: btn(1),                                  // B / Circle (hold descend)
      missileHold: btn(4),                              // LB / L1 (hold paint missiles)
      // Edge-triggered tactical actions
      dodgeEdge: edge(1),                               // B / Circle tap
      executeEdge: edge(2),                             // X / Square (Execute / Hack / Reload)
      swapWeaponEdge: edge(3),                          // Y / Triangle
      bladeToggleEdge: edge(11),                        // R3 toggle Gun/Blade
      wingmanEdge: edge(14),                            // D-Pad Left -> [Z] Wingman
      orbitalEdge: edge(15),                            // D-Pad Right -> [X] Orbital Strike
      overdriveEdge: edge(12),                          // D-Pad Up -> [V] Overdrive
      scanEdge: edge(13),                               // D-Pad Down -> [Tab] Scan
      hangarEdge: edge(8),                              // View / Share -> [G] Hangar
      pauseEdge: edge(9),                               // Menu / Options -> Pause
    }
    prevButtons = p.buttons.map(b => !!(b && (b.pressed || b.value > 0.45)))
    return out
  }

  function rumble(strong = 0.45, weak = 0.35, duration = 120) {
    const p = getPad()
    const act = p?.vibrationActuator
    if (!act || typeof act.playEffect !== 'function') return
    try {
      act.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        weakMagnitude: Math.max(0, Math.min(1, weak)),
        strongMagnitude: Math.max(0, Math.min(1, strong)),
      })
    } catch {}
  }

  return {
    poll,
    rumble,
    isConnected: () => !!getPad(),
    getName: () => connectedName,
  }
}
