export interface InputFrame {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  firing: boolean;
  firePressed: boolean;
  fireReleased: boolean;
  switchWeapon: boolean;
  interact: boolean;
  autoAim: boolean;
  touchAim: boolean;
}

export const touchInput = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  firing: false,
  switchQueued: false,
  interactQueued: false,
  skillQueued: false,
  active: false,
};

export function resetTouchInput(): void {
  touchInput.moveX = 0;
  touchInput.moveY = 0;
  touchInput.aimX = 0;
  touchInput.aimY = 0;
  touchInput.firing = false;
  touchInput.switchQueued = false;
  touchInput.interactQueued = false;
  touchInput.skillQueued = false;
  touchInput.active = false;
}

export function consumeSwitch(): boolean {
  const value = touchInput.switchQueued;
  touchInput.switchQueued = false;
  return value;
}

export function consumeInteract(): boolean {
  const value = touchInput.interactQueued;
  touchInput.interactQueued = false;
  return value;
}

export function consumeSkill(): boolean {
  const value = touchInput.skillQueued;
  touchInput.skillQueued = false;
  return value;
}