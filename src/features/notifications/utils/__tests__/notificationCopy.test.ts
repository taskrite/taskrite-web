import { notificationCopy } from '../notificationCopy';
it.each([
  ['task-assigned', 'Size görev atandı', 'Task assigned to you'],
  ['task-unassigned', 'Görev sizden alındı', 'Task assignment removed'],
  ['ticket-reply', 'Destek talebine yeni yanıt geldi', 'New reply to your support ticket'],
  ['task-watch-comment', 'Takip ettiğin göreve yorum yapıldı', 'New comment on a task you watch'],
  ['task-watch-moved', 'Takip ettiğin görev taşındı', 'A task you watch was moved'],
])('localizes persisted kind %s in both locales', (icon, tr, en) => {
  const source = { icon, title: 'Server title', content: 'Server content' };
  expect(notificationCopy(source, 'tr').title).toBe(tr);
  expect(notificationCopy(source, 'en').title).toBe(en);
});
it('preserves legacy content', () =>
  expect(notificationCopy({ title: 'Mention', content: 'Hello' }, 'en')).toEqual({
    title: 'Mention',
    content: 'Hello',
  }));
it('names the watched task in the body', () => {
  const copy = notificationCopy(
    { icon: 'task-watch-moved', title: 'x', content: 'Login', actionUrl: '/crm/products/1/tasks/9' },
    'en',
  );
  expect(copy.content).toMatch(/9 · Login moved to another column\.$/);
});

describe('English texts of the API in the Turkish interface', () => {
  it.each([
    ['Event started', 'Demo has started.', 'Etkinlik başladı', 'Demo başladı.'],
    // An all-day event has a date only.
    ['Event reminder', 'Demo starts on 2026-03-04.', 'Etkinlik hatırlatması', 'Demo, 04.03.2026 tarihinde başlıyor.'],
    [
      'Event reminder',
      'Demo starts on 2026-03-04 09:30 (Europe/Berlin).',
      'Etkinlik hatırlatması',
      'Demo, 04.03.2026 09:30 (Europe/Berlin) tarihinde başlıyor.',
    ],
    ['Ada mentioned you in a message', 'Team: hi @me', 'Ada bir mesajda sizden bahsetti', 'Team: hi @me'],
    [
      'You were mentioned in a chat',
      'Open the conversation to read the message.',
      'Bir sohbette sizden bahsedildi',
      'Mesajı okumak için konuşmayı açın.',
    ],
    [
      'New product invitation',
      'You were invited to Save as Draft as Developer.',
      'Yeni ürün daveti',
      'Save as Draft ürününe Developer rolüyle davet edildiniz.',
    ],
    ['Customer ticket assigned to you', 'CT-1 Help - Acme', 'Size müşteri talebi atandı', 'CT-1 Help - Acme'],
    ['Customer replied', 'CT-1 Help - Acme', 'Müşteri yanıt verdi', 'CT-1 Help - Acme'],
    ['Customer reopened the ticket', 'CT-1 Help - Acme', 'Müşteri talebi yeniden açtı', 'CT-1 Help - Acme'],
    [
      'New reply on a ticket you follow',
      'A new reply was added to SUP-7.',
      'Takip ettiğiniz talebe yeni yanıt geldi',
      'SUP-7 talebine yeni bir yanıt eklendi.',
    ],
    [
      'The status of a ticket you follow changed',
      'SUP-7: Open → In progress',
      'Takip ettiğiniz talebin durumu değişti',
      'SUP-7: Açık → Devam ediyor',
    ],
    [
      'Task due today',
      'Login in Mobile is due on 2026-03-04.',
      'Görevin son günü bugün',
      'Login (Mobile) için son tarih 04.03.2026.',
    ],
    [
      'Task due tomorrow',
      'Login in Mobile is due on 2026-03-04.',
      'Görevin son günü yarın',
      'Login (Mobile) için son tarih 04.03.2026.',
    ],
    [
      'Progress update requested',
      'Please respond to the update request on the assigned work item.',
      'İlerleme bilgisi istendi',
      'Lütfen size atanan işteki bilgi isteğini yanıtlayın.',
    ],
    [
      'Progress update reminder',
      'Please respond to the update request on the assigned work item.',
      'İlerleme bilgisi hatırlatması',
      'Lütfen size atanan işteki bilgi isteğini yanıtlayın.',
    ],
  ])('translates "%s"', (title, content, trTitle, trContent) => {
    expect(notificationCopy({ title, content }, 'tr')).toEqual({ title: trTitle, content: trContent });
    expect(notificationCopy({ title, content }, 'en')).toEqual({ title, content });
  });

  it('keeps texts it does not know', () => {
    const stored = { title: 'Etkinlik başladı', content: 'Demo başladı.' };
    expect(notificationCopy(stored, 'tr')).toEqual(stored);
    expect(notificationCopy({ title: 'Event started', content: 'Something else' }, 'tr').content).toBe(
      'Something else',
    );
  });
});
