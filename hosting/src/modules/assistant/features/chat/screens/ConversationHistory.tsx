import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner, EmptyState, Loading } from '@design/feedback';
import { Form, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Icon, Text } from '@design/typography';
import { useState } from 'react';
import type ChatTranslation from '../i18n/base';
import { formatConversationTitle } from '../services/conversationRecords';
import type { useConversationHistory } from './conversationHistory.viewmodel';

type History = ReturnType<typeof useConversationHistory>;
interface Action {
  kind: 'rename' | 'remove';
  id: string;
  title: string;
}
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function ConversationHistory({
  t,
  history,
  locale,
  busy,
  newConversation,
  openConversation,
  allowCreate,
}: {
  t: Pick<ChatTranslation, 'history' | 'newConversation'>;
  history: History;
  locale: string;
  busy: boolean;
  newConversation: () => void;
  openConversation: (id: string) => void;
  allowCreate: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [name, setName] = useState('');
  const text = t.history;
  const needle = fold(search.trim());
  const results = history.items
    .map((item) => ({ ...item, label: item.title ?? item.automaticTitle ?? text.untitled }))
    .filter((item) => fold(item.label).includes(needle));
  const [focusSearch, setFocusSearch] = useState(0);
  const close = () => {
    setOpen(false);
    setAction(null);
    setSearch('');
    setFocusSearch(0);
  };
  const datesWithTime = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const createButton = allowCreate && (
    <Button
      block
      disabled={busy}
      onClick={() => {
        close();
        newConversation();
      }}
    >
      <Icon name="plus" /> {t.newConversation}
    </Button>
  );
  return (
    <>
      <Button variant="secondary" size="small" onClick={() => setOpen(true)}>
        {text.label}
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title={text.label}
        closeLabel={text.close}
        placement="drawer"
        toolbar={
          <TextField
            label={text.search}
            type="search"
            value={search}
            onChange={setSearch}
            focusToken={focusSearch}
          />
        }
        footer={createButton}
      >
        <Stack>
          {history.listError && (
            <Banner tone="warning">
              <Stack>
                {text.listError}
                <Button variant="secondary" onClick={history.reload}>
                  {text.retry}
                </Button>
              </Stack>
            </Banner>
          )}
          {history.writeError && <Banner tone="warning">{text.writeError}</Banner>}
          {history.pending ? (
            <Text variant="muted">{text.syncing}</Text>
          ) : (
            history.cached && history.items.length > 0 && <Text variant="muted">{text.cached}</Text>
          )}
          {history.listLoading ? (
            <Loading label={text.loading} />
          ) : results.length ? (
            <List label={text.label}>
              {results.map(({ id, label, updatedAt }) => (
                <ListItem
                  key={id}
                  title={label}
                  subtitle={datesWithTime.format(new Date(updatedAt))}
                  current={id === history.routeId}
                  {...(busy
                    ? {}
                    : {
                        onSelect: () => {
                          close();
                          openConversation(id);
                        },
                      })}
                  trailing={
                    <Row wrap={false} gap={1}>
                      <Button
                        size="icon"
                        variant="ghost"
                        tooltip={text.rename}
                        accessibleLabel={`${text.rename}: ${label}`}
                        disabled={busy}
                        onClick={() => {
                          setName(label);
                          setAction({ kind: 'rename', id, title: label });
                        }}
                      >
                        <Icon name="pencil" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        tooltip={text.remove}
                        accessibleLabel={`${text.remove}: ${label}`}
                        disabled={busy}
                        onClick={() => setAction({ kind: 'remove', id, title: label })}
                      >
                        <Icon name="trash" />
                      </Button>
                    </Row>
                  }
                />
              ))}
            </List>
          ) : (
            !history.listError && (
              <EmptyState
                icon={<Icon name={needle ? 'search' : 'message-circle'} size={24} />}
                title={needle ? text.noResults : history.cached ? text.noCache : text.empty}
              />
            )
          )}
        </Stack>
      </Sheet>
      <Sheet
        open={action !== null}
        onClose={() => setAction(null)}
        closeLabel={text.close}
        title={action?.kind === 'rename' ? text.rename : text.remove}
      >
        {action?.kind === 'rename' ? (
          <Form
            onSubmit={() => {
              const title = formatConversationTitle(name);
              if (!title) return;
              history.rename(action.id, title);
              setAction(null);
              if (needle && !fold(title).includes(needle)) setFocusSearch((token) => token + 1);
            }}
          >
            <TextField label={text.name} value={name} onChange={setName} autoFocus />
            <Row justify="end">
              <Button variant="ghost" onClick={() => setAction(null)}>
                {text.cancel}
              </Button>
              <Button type="submit" disabled={!name.trim()}>
                {text.save}
              </Button>
            </Row>
          </Form>
        ) : (
          action?.kind === 'remove' && (
            <Stack>
              <Text>{text.confirmRemove(action.title)}</Text>
              <Row justify="end">
                <Button variant="ghost" autoFocus onClick={() => setAction(null)}>
                  {text.cancel}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    history.remove(action.id);
                    setAction(null);
                    setFocusSearch((token) => token + 1);
                  }}
                >
                  {text.remove}
                </Button>
              </Row>
            </Stack>
          )
        )}
      </Sheet>
    </>
  );
}
