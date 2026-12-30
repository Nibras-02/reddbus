import { Delivery, DeliveryStatus, Topic } from '../../core/notifications';
import { IconName } from '../../shared/icons';

export const TOPICS: { id: Topic; name: string; text: string; icon: IconName }[] = [
  { id: 'booking', name: 'Booking confirmations', text: 'Your ticket after payment', icon: 'ticket' },
  { id: 'cancellation', name: 'Cancellations', text: 'Cancelled tickets and buses, with the refund', icon: 'ban' },
  { id: 'schedule', name: 'Schedule changes', text: 'When your bus leaves later than planned', icon: 'clock' },
  { id: 'reminder', name: 'Journey reminders', text: 'Before your bus leaves', icon: 'bell-ring' },
  { id: 'offer', name: 'Offers', text: 'Lower fares and new routes', icon: 'tag' },
];

export const topicIcon = (topic: string): IconName => TOPICS.find((t) => t.id === topic)?.icon ?? 'bell';

export const STATUS_NAMES: Record<DeliveryStatus, string> = {
  queued: 'Waiting',
  sending: 'Sending',
  retrying: 'Trying again',
  sent: 'Sent',
  delivered: 'Delivered',
  opened: 'Opened',
  failed: 'Failed',
  skipped: 'Not sent',
};

/** The colour of the small status label. */
export const statusTone = (status: DeliveryStatus): string =>
  ({ sent: 'good', delivered: 'good', opened: 'good', failed: 'brand', retrying: 'sun' })[status as string] ?? '';

const REASONS: Record<string, string> = {
  'switched-off': 'Switched off in the settings',
  'no-device': 'No device has push messages turned on',
  'not-set-up': 'Push messages are not set up on the server',
  'sample-address': 'This is a sample address that cannot receive email',
  'too-late': 'The bus had already left',
  removed: 'It no longer exists',
  terminal: 'Email is not set up, so it was printed in the server terminal',
  'address-refused': 'The mail server refused this address',
  'mail-server': 'The mail server did not accept it',
  'push-service': 'The push service did not accept it',
  server: 'Something went wrong on our side',
};

export const reasonOf = (delivery: Delivery): string => REASONS[delivery.code] ?? '';
