import React from 'react';
import clsx from 'clsx';
import { taskHref } from '@/features/task-management/utils/taskKey';
import type { Locale } from '@/i18n';
import { ChatTaskKeyLink } from '../../components/messages/ChatTaskKeyLink';
import type { MentionDirectory } from '../../hooks/logic/mentionDirectory';
import { parseChatTextBlocks } from '../../utils/messages/messageRichText';
import { splitInlineFormatting } from '../../utils/messages/messageInlineFormat';
import { tokenizeChatInline } from '../../utils/messages/messageTokens';

export type MessageTextContext = {
  mentionDirectory: MentionDirectory;
  /** Turns task keys (AM-12) into links. */
  linkTasks: boolean;
  locale: Locale;
  navigate: React.ComponentProps<typeof ChatTaskKeyLink>['onNavigate'];
};

type TextProps = { text: string; context: MessageTextContext };

/** Mentions, task keys (AM-12 -> the task) and web links. */
const InlineTokens: React.FC<TextProps> = ({ text, context }) => {
  const { mentionDirectory, linkTasks, locale, navigate } = context;
  return tokenizeChatInline(text, { tasks: linkTasks }).map((token, index) => {
    if (token.type === 'text') return <React.Fragment key={index}>{token.text}</React.Fragment>;
    if (token.type === 'mention') {
      // Stored as @username; shown as the person's name. Unknown names stay plain text (no false highlight).
      const person = mentionDirectory.get(token.username.toLowerCase());
      if (!person) return <React.Fragment key={index}>{token.text}</React.Fragment>;
      return (
        <span
          key={index}
          title={`@${person.username}`}
          className={clsx(
            'font-semibold px-1 rounded',
            'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
          )}
        >
          @{person.displayName}
        </span>
      );
    }
    if (token.type === 'task') {
      return (
        <ChatTaskKeyLink
          key={index}
          id={token.id}
          label={token.text}
          href={taskHref(token.id, token.productId)}
          locale={locale}
          onNavigate={navigate}
        />
      );
    }
    return (
      <a key={index} href={token.href} target="_blank" rel="noopener noreferrer nofollow" className="chat-inline-link">
        {token.text}
      </a>
    );
  });
};

/** Bold, italic, strike and code marks around inline text. */
const FormattedText: React.FC<TextProps> = ({ text, context }) =>
  splitInlineFormatting(text).map((segment, index) => {
    if (segment.format === 'code')
      return (
        <code key={index} className="chat-inline-code">
          {segment.text}
        </code>
      );
    const inner = <InlineTokens text={segment.text} context={context} />;
    if (segment.format === 'bold')
      return (
        <strong key={index} className="font-semibold">
          {inner}
        </strong>
      );
    if (segment.format === 'italic') return <em key={index}>{inner}</em>;
    if (segment.format === 'strike') return <s key={index}>{inner}</s>;
    return <React.Fragment key={index}>{inner}</React.Fragment>;
  });

type TextBlocksProps = { blocks: ReturnType<typeof parseChatTextBlocks>; context: MessageTextContext };

const TextBlocks: React.FC<TextBlocksProps> = ({ blocks, context }) =>
  blocks.map((block, index) => {
    if (block.type === 'paragraph')
      return (
        <div key={`p-${index}`} className="whitespace-pre-wrap">
          <FormattedText text={block.lines.join('\n')} context={context} />
        </div>
      );

    const ListTag = block.ordered ? 'ol' : 'ul';
    return (
      <ListTag
        key={`l-${index}`}
        start={block.ordered ? block.start : undefined}
        className={clsx('my-1 space-y-1 ps-5 text-[13px] leading-5', block.ordered ? 'list-decimal' : 'list-disc')}
      >
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex} className="ps-1">
            <div>
              <FormattedText text={item.content} context={context} />
            </div>
            {item.children.length > 0 && (
              <div className="mt-1">
                <TextBlocks blocks={item.children} context={context} />
              </div>
            )}
          </li>
        ))}
      </ListTag>
    );
  });

/** The text of a message: paragraphs and nested lists with their inline formatting. */
export const MessageText: React.FC<TextProps> = ({ text, context }) => (
  <div className="space-y-1">
    <TextBlocks blocks={parseChatTextBlocks(text)} context={context} />
  </div>
);
