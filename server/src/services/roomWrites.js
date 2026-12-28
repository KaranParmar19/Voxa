// Serialize mutations in arrival order, including async authorization and persistence.
// A failed operation must not block the next one or retain an idle room.
const pending = new Map();

export function inOrder(key, operation) {
    const task = (pending.get(key) || Promise.resolve()).then(operation);
    const release = () => {
        if (pending.get(key) === tail) pending.delete(key);
    };
    const tail = task.then(release, release);
    pending.set(key, tail);
    return task;
}
