import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';

/** Emulate server sending initial synchronized document */
export const simulateYjsInitialSync = (socket, codeText = '') => {
  const tempDoc = new Y.Doc();
  const ytext = tempDoc.getText('monaco');
  if (codeText) {
    ytext.insert(0, codeText);
  }
  const update = Y.encodeStateAsUpdate(tempDoc);
  socket.simulateServerEvent('yjs-sync', Array.from(update));
  tempDoc.destroy();
};

/** Emulate remote user typing code */
export const simulateRemoteCodeEdit = (socket, appendText) => {
  const tempDoc = new Y.Doc();
  const ytext = tempDoc.getText('monaco');
  ytext.insert(0, appendText);
  const update = Y.encodeStateAsUpdate(tempDoc);
  socket.simulateServerEvent('yjs-update', Array.from(update));
  tempDoc.destroy();
};

/** Emulate remote user cursor awareness */
export const simulateRemoteCursorAwareness = (socket, remoteUser = {}) => {
  const tempDoc = new Y.Doc();
  const awareness = new awarenessProtocol.Awareness(tempDoc);
  awareness.setLocalStateField('user', {
    name: remoteUser.name || 'Remote Peer',
    color: remoteUser.color || '#3b82f6',
  });
  const update = awarenessProtocol.encodeAwarenessUpdate(awareness, [awareness.clientID]);
  socket.simulateServerEvent('yjs-awareness', Array.from(update));
  awareness.destroy();
  tempDoc.destroy();
};

export default {
  simulateYjsInitialSync,
  simulateRemoteCodeEdit,
  simulateRemoteCursorAwareness,
};
