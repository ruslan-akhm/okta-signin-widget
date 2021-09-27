/* eslint max-params:[2, 16] */
import { internal } from 'okta';
import createAuthClient from 'widget/createAuthClient';
import Router from 'LoginRouter';
import Beacon from 'helpers/dom/Beacon';
import Form from 'helpers/dom/VerifyCustomFactorForm';
import Util from 'helpers/mocks/Util';
import Expect from 'helpers/util/Expect';
import Factor from '../../../src/models/Factor';
import responseMfaEnrollActivateClaimsProvider from 'helpers/xhr/MFA_ENROLL_ACTIVATE_ClaimsProvider';
import resNoPermissionError from 'helpers/xhr/NO_PERMISSION_error';
import AppState from 'v2/models/AppState';
import responseMfaEnrollAll from 'helpers/xhr/MFA_ENROLL_allFactors';
import VerifyCustomFactorController from '../../../src/VerifyCustomFactorController';
import responseSuccess from 'helpers/xhr/SUCCESS';
import $sandbox from 'sandbox';
import LoginUtil from 'util/Util';
const SharedUtil = internal.util.Util;
const itp = Expect.itp;

Expect.describe('VerifyCustomFactor', function() {
  const responseCopy = Util.deepCopy(responseMfaEnrollActivateClaimsProvider);
  const mockVerifiedTransactionData = responseCopy['response']['_embedded']['factors'];

  const mockTransaction =  {
    'factors': [
      {
        'id': 'clphnxrY5beGtUu610g4',
        'factorType': 'claims_provider',
        'provider': 'CUSTOM',
        'vendorName': 'v1-200-idp-trex',
        'verify': (data) => {
          if (data) {
            return new Promise((resolve) => {
              resolve(mockVerifiedTransactionData);
            });
          }
        }
      },
    ],
  };

  function setup(factorType, skipIdpFactorVerificationBtn, provider) {
    const setNextResponse = Util.mockAjax([responseMfaEnrollAll]);
    const baseUrl = 'https://foo.com';
    const authClient = createAuthClient({ issuer: baseUrl, transformErrorXHR: LoginUtil.transformErrorXHR });
    const successSpy = jasmine.createSpy('success');
    const afterErrorHandler = jasmine.createSpy('afterErrorHandler');

    const router = new Router({
      el: $sandbox,
      baseUrl: baseUrl,
      authClient: authClient,
      globalSuccessFn: successSpy,
    });

    router.on('afterError', afterErrorHandler);
    Util.registerRouter(router);
    Util.mockRouterNavigate(router);

    setNextResponse(responseMfaEnrollAll);
    router.refreshAuthState('dummy-token');

    return Expect.waitForEnrollChoices().then(function() {
      switch (factorType) {
      case 'custom_oidc':
        router.enrollOIDCFactor();
        break;
      case 'custom_saml':
        router.enrollSAMLFactor();
        break;
      case 'claims_provider':
        router.enrollClaimsFactor();
        break;
      }

      const appState = new AppState();
      appState.set('transaction', mockTransaction);
      appState.set('factors', new Factor.Collection(mockTransaction['factors'].map((factor) => factor)));

      const redirectUrl = 'http://rain.okta1.com:1802/sso/idps/idpId?stateToken=testStateToken';
      appState.set('verifyCustomFactorRedirectUrl', redirectUrl);

      return new VerifyCustomFactorController({
        router,
        beacon: new Beacon($sandbox),
        form: new Form($sandbox),
        ac: authClient,
        setNextResponse,
        successSpy,
        afterErrorHandler,
        appState,
        factorType,
        provider,
        'features.skipIdpFactorVerificationBtn': skipIdpFactorVerificationBtn,
      });
    });
  }

  Expect.describe('Verify custom factor', function() {
    Expect.describe('CUSTOM_CLAIMS when SKIP_IDP_FACTOR_VERIFICATION_BUTTON FF is on', function() {
      itp('displays the redirect subtitle', function() {
        return setup('claims_provider', true, 'CUSTOM').then(function(test) {
          const factor = test.options.appState.get('factors').findWhere({
            provider: 'CUSTOM',
            factorType: 'claims_provider'
          });

          test.options.setNextResponse(responseSuccess);
          setTimeout(() => {
            expect(test.options.form.subtitleText()).toBe(`Redirecting to ${factor.options.vendorName}...`);
          }, 5000);

        });
      });

      itp('has a "back" link in the footer', function() {
        return setup('claims_provider', true, 'CUSTOM').then(function(test) {
          setTimeout(() => {
            Expect.isVisible(test.options.form.backLink());
          }, 5000);
        });
      });

      itp('hides the button bar', function() {
        return setup('claims_provider', true, 'CUSTOM').then(function(test) {
          test.options.setNextResponse(responseSuccess);
          setTimeout(() => {
            expect(test.options.form.buttonBar().hasClass('hide')).toBe(true);
          }, 5000);
        });
      });

      itp('shows the waiting spinner', function() {
        return setup('claims_provider', true, 'CUSTOM').then(function(test) {
          test.options.setNextResponse(responseSuccess);
          expect(test.options.form.hasSpinner().hasClass('hide')).toBe(false);
        });
      });

      itp('redirects to third party automatically', function() {
        spyOn(SharedUtil, 'redirect');
        return setup('claims_provider', true, 'CUSTOM')
          .then(function(test) {
            test.options.setNextResponse([responseMfaEnrollActivateClaimsProvider, responseSuccess]);
            test.initialize();
          }).then(function() {
            setTimeout(() => {
              expect(SharedUtil.redirect).toHaveBeenCalledWith(
                'http://rain.okta1.com:1802/sso/idps/idpId?stateToken=testStateToken',
              );
            }, 5000);
          });
      });

      itp('displays error when error response received', function() {
        return setup('claims_provider', true, 'CUSTOM')
          .then(function(test) {
            test.options.setNextResponse(resNoPermissionError);
            test.options.form.submit();
            return Expect.waitForFormError(test.options.form, test.options);
          })
          .then(function(test) {
            expect(test.form.hasErrors()).toBe(true);
            expect(test.form.errorMessage()).toBe('You do not have permission to perform the requested action');
          });
      });
    });

    Expect.describe('CUSTOM_CLAIMS when SKIP_IDP_FACTOR_VERIFICATION_BUTTON FF is OFF', function() {
      itp('displays correct subtitle', function() {
        return setup('claims_provider', false, 'CUSTOM').then(function(test) {
          test.options.setNextResponse(responseSuccess);
          expect(test.options.form.subtitleText()).toBe('Clicking below will redirect to MFA enrollment with IDP factor');
        });
      });

      itp('has a "back" link in the footer', function() {
        return setup('claims_provider', false, 'CUSTOM').then(function(test) {
          setTimeout(() => {
            Expect.isVisible(test.options.form.backLink());
          }, 5000);
        });
      });

      itp('shows the button bar', function() {
        return setup('claims_provider', false, 'CUSTOM').then(function(test) {
          test.options.setNextResponse(responseSuccess);
          expect(test.options.form.buttonBar().hasClass('hide')).toBe(false);
        });
      });

      itp('hides the waiting spinner', function() {
        return setup('claims_provider', false, 'CUSTOM').then(function(test) {
          test.options.setNextResponse(responseSuccess);
          setTimeout(() => {
            expect(test.options.form.hasSpinner().hasClass('hide')).toBe(true);
          }, 5000);
        });
      });

      itp('redirects to third party when Verify button is clicked', function() {
        spyOn(SharedUtil, 'redirect');
        return setup('claims_provider', false, 'CUSTOM')
          .then(function(test) {
            test.options.setNextResponse([responseMfaEnrollActivateClaimsProvider, responseSuccess]);
            test.options.form.submit();
            return Expect.waitForSpyCall(SharedUtil.redirect);
          })
          .then(function() {
            setTimeout(() => {
              expect(SharedUtil.redirect).toHaveBeenCalledWith(
                'http://rain.okta1.com:1802/sso/idps/idpId?stateToken=testStateToken',
              );
            }, 5000);
          });
      });

      itp('displays error when error response received', function() {
        return setup('claims_provider', false, 'CUSTOM')
          .then(function(test) {
            test.options.setNextResponse(resNoPermissionError);
            test.options.form.submit();
            return Expect.waitForFormError(test.options.form, test.options);
          })
          .then(function(test) {
            expect(test.form.hasErrors()).toBe(true);
            expect(test.form.errorMessage()).toBe('You do not have permission to perform the requested action');
          });
      });
    });
  });
});
