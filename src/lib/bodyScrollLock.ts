type Lock = { owners: Set<symbol>; ownedAttribute: boolean };
const locks = new WeakMap<HTMLElement, Lock>();
const attribute = "data-dialog-scroll-locked";

/** Each modal owns one release token. Never capture or overwrite inline overflow styles. */
export function acquireBodyScrollLock() {
  const body = document.body;
  let lock = locks.get(body);
  if (!lock) {
    lock = { owners: new Set(), ownedAttribute: !body.hasAttribute(attribute) };
    locks.set(body, lock);
    body.setAttribute(attribute, "");
  }
  const owner = Symbol("dialog scroll lock");
  lock.owners.add(owner);
  return () => {
    if (!lock.owners.delete(owner) || lock.owners.size) return;
    if (lock.ownedAttribute) body.removeAttribute(attribute);
    locks.delete(body);
  };
}
