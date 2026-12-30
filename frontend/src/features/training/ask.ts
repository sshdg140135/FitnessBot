export function ask(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'confirmBox';
    dialog.setAttribute('aria-label', message);
    const text = document.createElement('p');
    text.textContent = message;
    dialog.append(text);
    for (const label of ['取消', '确认']) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = () => dialog.close(label);
      dialog.append(button);
    }
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === '确认');
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
