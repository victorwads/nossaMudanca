import { useState } from 'react';
import {
  Avatar,
  AvatarButton,
  FileButton,
  MediaField,
  PersonList,
  PhotoCardList,
  PhotoView,
  Thumbnail,
} from '../media';
import { Row, Stack } from '../containers';

export function MediaPreview() {
  const [message, setMessage] = useState('Choose a photo or open the profile.');
  return (
    <Stack>
      <Row>
        <Avatar name="Alex" />
        <Avatar name="Sam" size="large" />
        <AvatarButton
          name="Alex"
          label="Open profile"
          onClick={() => setMessage('Profile selected')}
        />
        <Thumbnail alt="Box" color="#e8d5bd" />
      </Row>
      <FileButton
        label="Choose photos"
        onFiles={(files) => setMessage(`${files.length} file(s) selected`)}
        multiple
      />
      <FileButton
        label="Unavailable"
        onFiles={(files) => setMessage(`${files.length} file(s) selected`)}
        disabled
      />
      <MediaField label="Selection" value={message} pendingLabel="Pending" />
      <MediaField label="Description" value="A packed box" pendingLabel="Pending" source="AI" />
      <MediaField label="Text" value={null} pendingLabel="Pending" />
      <MediaField label="Text" value="" pendingLabel="Pending" emptyLabel="No text found" />
      <PersonList
        label="People"
        people={[
          { id: 'alex', name: 'Alex' },
          { id: 'sam', name: 'Sam' },
        ]}
      />
      <PhotoCardList
        label="Photos"
        photos={[
          {
            id: 'photo',
            url: null,
            alt: 'Box',
            openLabel: 'Open photo',
            status: { label: 'Uploading', tone: 'info' },
            fields: [
              { id: 'description', label: 'Description', value: null, pendingLabel: 'Pending' },
            ],
          },
        ]}
      />
      <PhotoView url={null} alt="Photo loading" />
    </Stack>
  );
}
