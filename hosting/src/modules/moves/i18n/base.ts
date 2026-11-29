import type { Translation } from '@wads.dev/i18n-ts';
import type MembershipTranslation from '../features/membership/i18n/base';

export default interface MovesTranslation extends Translation {
  membership: MembershipTranslation;
}
