// Minimal object pool: acquire() reuses a released object (or builds one) and runs reset(obj, ...args).
export class Pool {
  constructor(create, reset) { this.create = create; this.reset = reset; this.free = []; this.created = 0; }
  acquire(...args) {
    let o = this.free.pop();
    if (!o) { o = this.create(); this.created++; }
    if (this.reset) this.reset(o, ...args);
    return o;
  }
  release(o) { this.free.push(o); }
  releaseAll(list) { for (const o of list) this.free.push(o); list.length = 0; }
}
