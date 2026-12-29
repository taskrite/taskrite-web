import { parseEmbedMessage } from '../messageFormatting';
test('5000 plain chat messages skip JSON parsing while object and whitespace handling remain compatible', () => {
  const parse = jest.spyOn(JSON, 'parse');
  try {
    for (let index = 0; index < 5000; index++) expect(parseEmbedMessage('Plain message ' + index)).toBeNull();
    expect(parse).not.toHaveBeenCalled();
    const task = ' \r\n ' + JSON.stringify({ type: 'task', task: { taskId: 1 } });
    expect(parseEmbedMessage(task)).toMatchObject({ type: 'task', task: { taskId: 1 } });
    expect(parse).toHaveBeenCalledTimes(1);
    expect(parseEmbedMessage('{invalid')).toBeNull();
    expect(parseEmbedMessage('42')).toBeNull();
    expect(parseEmbedMessage('[{"type":"task"}]')).toBeNull();
    expect(parseEmbedMessage('null')).toBeNull();
    console.info(
      JSON.stringify({
        benchmark: 'phase4-plain-message-JSON',
        messages: 5000,
        beforeJSONParseCalls: 5000,
        afterJSONParseCalls: 0,
      }),
    );
  } finally {
    parse.mockRestore();
  }
});
