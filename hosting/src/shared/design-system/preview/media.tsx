import type { ComponentName } from './reference';
import { useState } from 'react';
import {
  Avatar,
  AvatarButton,
  FileButton,
  MediaField,
  MediaOrigin,
  PersonList,
  PhotoCardList,
  PhotoView,
  Thumbnail,
} from '../media';

export function MediaPreview({ name }: { name: ComponentName<'media'> }) {
  const [message, setMessage] = useState('Choose a photo or open the profile.');

  switch (name) {
    case 'Avatar':
      return (
        <>
          <Avatar name="Alex" />
          <Avatar name="Sam" size="large" />
        </>
      );
    case 'AvatarButton':
      return (
        <>
          <AvatarButton
            name="Alex"
            label="Open profile"
            onClick={() => setMessage('Profile selected')}
          />
          <output>{message}</output>
        </>
      );
    case 'FileButton':
      return (
        <>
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
          <output>{message}</output>
        </>
      );
    case 'MediaOrigin':
      return (
        <MediaOrigin
          source={['On device · gemini-nano', 'In the cloud (Vertex AI) · gemini-3.8-flash']}
        />
      );
    case 'MediaField':
      return (
        <>
          <MediaField label="Selection" value={message} pendingLabel="Pending" />
          <MediaField label="Description" value="A packed box" pendingLabel="Pending" source="AI" />
          <MediaField label="Text" value={null} pendingLabel="Pending" />
          <MediaField label="Text" value="" pendingLabel="Pending" emptyLabel="No text found" />
        </>
      );
    case 'PersonList':
      return (
        <PersonList
          label="People"
          people={[
            { id: 'alex', name: 'Alex' },
            { id: 'sam', name: 'Sam' },
          ]}
        />
      );
    case 'PhotoCardList':
      return (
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
      );
    case 'PhotoView':
      return <PhotoView url={null} alt="Photo loading" />;
    case 'Thumbnail':
      return <Thumbnail alt="Box" color="#e8d5bd" />;
  }
}
