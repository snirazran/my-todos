import { actionPriceRef } from './tokens';
import {
  PURCHASING_ACTIONS,
  isBlockingTemplate,
  riveButtonElementId,
  type CampaignOffer,
  type CampaignReward,
  type CampaignRewardGrant,
  type CampaignTemplate,
  type CtaAction,
  type RewardKind,
  type SignalAction,
} from './types';

export const PRODUCT_CONTENTS = ['product', 'campaign'] as const;
export type ProductContents = (typeof PRODUCT_CONTENTS)[number];

export const PAID_CONTENT_KINDS: RewardKind[] = ['flies', 'item'];

export const CTA_ELEMENT_ID = 'cta';

type ButtonOwner = {
  packId?: string;
  productId?: string;
  reward?: CampaignReward;
};

export type PurchaseCampaign = {
  template: CampaignTemplate;
  offer: CampaignOffer;
  cta: ButtonOwner & { action: CtaAction };
  canvas: { elements: (ButtonOwner & { id: string; label?: string; action?: CtaAction })[] };
  rive: { buttons: (ButtonOwner & { signal: string; action: SignalAction })[] };
};

export type PurchaseButton = {
  elementId: string;
  label: string;
  ref: string;
  grants: CampaignRewardGrant[];
};

export function paidGrants(reward: Pick<CampaignReward, 'grants'> | null | undefined): CampaignRewardGrant[] {
  return (reward?.grants ?? []).flatMap((grant): CampaignRewardGrant[] => {
    const amount = Math.floor(grant.amount);
    if (!PAID_CONTENT_KINDS.includes(grant.kind) || !(amount > 0)) return [];
    if (grant.kind === 'flies') return [{ kind: grant.kind, amount }];
    return grant.id ? [{ kind: grant.kind, id: grant.id, amount }] : [];
  });
}

export const grantsKey = (grants: CampaignRewardGrant[]) =>
  grants
    .map((grant) => `${grant.kind}:${grant.id ?? ''}:${grant.amount}`)
    .sort()
    .join('|');

export function purchaseButtons(campaign: PurchaseCampaign): PurchaseButton[] {
  const buttons: PurchaseButton[] = [];
  const add = (elementId: string, label: string, action: CtaAction | undefined, owner: ButtonOwner) => {
    if (!action || !PURCHASING_ACTIONS.includes(action)) return;
    buttons.push({
      elementId,
      label,
      ref: actionPriceRef(action, owner, campaign),
      grants: action === 'buy_product' ? paidGrants(owner.reward) : [],
    });
  };

  if (isBlockingTemplate(campaign.template)) {
    campaign.canvas.elements.forEach((element) =>
      add(element.id, element.label || 'Button', element.action, element),
    );
  } else {
    add(CTA_ELEMENT_ID, 'Main button', campaign.cta.action, campaign.cta);
  }
  campaign.rive.buttons.forEach((button) => {
    const inherits = button.action === 'cta';
    add(
      riveButtonElementId(button.signal),
      button.signal,
      button.action === 'cta' ? campaign.cta.action : button.action,
      inherits ? campaign.cta : button,
    );
  });
  return buttons;
}
