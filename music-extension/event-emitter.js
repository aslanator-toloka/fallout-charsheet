/* Замена node-модуля events для браузера.
   SDK Owlbear Rodeo наследует MessageBus от EventEmitter и пользуется только
   этими методами; полный полифил (12 КБ вместе с async_hooks) ради них не нужен.
   Если после обновления SDK ему понадобится что-то ещё, сборка упадёт не здесь,
   а в браузере — поэтому tools/sheet/build_obr.py сверяет список методов. */

export class EventEmitter {
  constructor() {
    this._events = new Map();
  }

  on(name, fn) {
    const list = this._events.get(name);
    if (list) list.push(fn);
    else this._events.set(name, [fn]);
    return this;
  }

  addListener(name, fn) {
    return this.on(name, fn);
  }

  once(name, fn) {
    const wrapper = (...args) => {
      this.off(name, wrapper);
      fn(...args);
    };
    // off(name, fn) должен снимать и подписку, сделанную через once
    wrapper.listener = fn;
    return this.on(name, wrapper);
  }

  off(name, fn) {
    const list = this._events.get(name);
    if (!list) return this;
    const rest = list.filter((item) => item !== fn && item.listener !== fn);
    if (rest.length) this._events.set(name, rest);
    else this._events.delete(name);
    return this;
  }

  removeListener(name, fn) {
    return this.off(name, fn);
  }

  removeAllListeners(name) {
    if (name === undefined) this._events.clear();
    else this._events.delete(name);
    return this;
  }

  emit(name, ...args) {
    const list = this._events.get(name);
    if (!list || !list.length) return false;
    for (const fn of list.slice()) fn(...args);
    return true;
  }

  listenerCount(name) {
    return (this._events.get(name) || []).length;
  }

  listeners(name) {
    return (this._events.get(name) || []).slice();
  }

  eventNames() {
    return [...this._events.keys()];
  }

  setMaxListeners() {
    // Ограничения на число слушателей здесь нет, предупреждать не о чем.
    return this;
  }

  getMaxListeners() {
    return Infinity;
  }
}

export default EventEmitter;
