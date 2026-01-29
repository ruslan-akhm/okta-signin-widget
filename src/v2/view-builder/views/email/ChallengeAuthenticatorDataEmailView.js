import { loc } from 'okta';
import { BaseForm } from '../../internals';
import BaseAuthenticatorView from '../../components/BaseAuthenticatorView';

const Body = BaseForm.extend({
  className: 'email-authenticator-challenge',

  title() {
    return loc('oie.email.verify.alternate.magicLinkToYourEmail', 'login');
  },

  save() {
    return loc('oie.email.primaryButton', 'login');
  },

  initialize() {
    BaseForm.prototype.initialize.apply(this, arguments);
    
    const { email } = this.options.currentViewState.relatesTo?.value?.profile || {};
    const emailText = email || loc('oie.email.label', 'login');
    
    // Add subtitle explaining that verification will be sent to email
    this.add(`<div class="okta-form-subtitle" data-se="o-form-explain">
      ${loc('oie.email.verify.alternate.magicLinkToEmailAddress', 'login', [emailText])}
    </div>`);
  },

  getUISchema() {
    // Get base UI schema
    const uiSchemas = BaseForm.prototype.getUISchema.apply(this, arguments);
    // Filter out methodType if it's not needed (email typically doesn't have multiple methods)
    return uiSchemas.filter(schema => schema.name !== 'authenticator.methodType');
  },
});

export default BaseAuthenticatorView.extend({
  Body,
});
