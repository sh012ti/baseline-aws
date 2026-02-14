import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import { Construct } from "constructs";

export interface AuthStackProps extends cdk.StackProps {
    readonly envName: string;
    readonly callbackUrls?: string[];
    readonly logoutUrls?: string[];
}

export class AuthStack extends cdk.Stack {
    public readonly userPool: cognito.UserPool;
    public readonly userPoolClient: cognito.UserPoolClient;

    constructor(scope: Construct, id: string, props: AuthStackProps) {
        super(scope, id, props);

        const { envName } = props;

        // ---------------------------------------------------------------
        // Cognito User Pool
        // ---------------------------------------------------------------
        this.userPool = new cognito.UserPool(this, "UserPool", {
            userPoolName: `baseline-${envName}-user-pool`,

            // Sign-in configuration
            signInAliases: {
                email: true,
            },
            selfSignUpEnabled: true,

            // Auto-verification
            autoVerify: {
                email: true,
            },

            // Standard attributes
            standardAttributes: {
                email: {
                    required: true,
                    mutable: true,
                },
                givenName: {
                    required: true,
                    mutable: true,
                },
                familyName: {
                    required: true,
                    mutable: true,
                },
            },

            // Password policy — strong: 12+ chars, mixed case, digits, symbols
            passwordPolicy: {
                minLength: 12,
                requireLowercase: true,
                requireUppercase: true,
                requireDigits: true,
                requireSymbols: true,
                tempPasswordValidity: cdk.Duration.days(7),
            },

            // MFA — optional with TOTP
            mfa: cognito.Mfa.OPTIONAL,
            mfaSecondFactor: {
                sms: false,
                otp: true,
            },

            // Account recovery — email only
            accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,

            // Security
            advancedSecurityMode: cognito.AdvancedSecurityMode.ENFORCED,

            // Removal policy — RETAIN in prod, DESTROY in dev
            removalPolicy:
                envName === "prod"
                    ? cdk.RemovalPolicy.RETAIN
                    : cdk.RemovalPolicy.DESTROY,

            // Email configuration — use Cognito default (SES can be configured later)
            email: cognito.UserPoolEmail.withCognito(),
        });

        // ---------------------------------------------------------------
        // User Pool Domain (for hosted UI / OAuth endpoints)
        // ---------------------------------------------------------------
        this.userPool.addDomain("UserPoolDomain", {
            cognitoDomain: {
                domainPrefix: `baseline-${envName}-${this.account}`,
            },
        });

        // ---------------------------------------------------------------
        // Callback & Logout URLs
        // ---------------------------------------------------------------
        const defaultCallbackUrls = [
            "http://localhost:5173/callback",
            "http://localhost:5173",
        ];
        const defaultLogoutUrls = [
            "http://localhost:5173/logout",
            "http://localhost:5173",
        ];

        const callbackUrls = [
            ...defaultCallbackUrls,
            ...(props.callbackUrls ?? []),
        ];
        const logoutUrls = [...defaultLogoutUrls, ...(props.logoutUrls ?? [])];

        // ---------------------------------------------------------------
        // User Pool Client — SPA (browser) client
        // ---------------------------------------------------------------
        this.userPoolClient = this.userPool.addClient("SPAClient", {
            userPoolClientName: `baseline-${envName}-spa-client`,

            // Auth flows — SRP only, no direct password flow
            authFlows: {
                userSrp: true,
                userPassword: false,
                adminUserPassword: false,
                custom: false,
            },

            // OAuth configuration
            oAuth: {
                flows: {
                    authorizationCodeGrant: true,
                    implicitCodeGrant: false,
                },
                scopes: [
                    cognito.OAuthScope.OPENID,
                    cognito.OAuthScope.EMAIL,
                    cognito.OAuthScope.PROFILE,
                ],
                callbackUrls,
                logoutUrls,
            },

            // Token validity
            accessTokenValidity: cdk.Duration.hours(1),
            idTokenValidity: cdk.Duration.hours(1),
            refreshTokenValidity: cdk.Duration.days(30),

            // Security
            preventUserExistenceErrors: true,
            generateSecret: false, // SPAs cannot securely store a client secret

            // Supported identity providers
            supportedIdentityProviders: [
                cognito.UserPoolClientIdentityProvider.COGNITO,
            ],
        });

        // ---------------------------------------------------------------
        // CloudFormation Outputs
        // ---------------------------------------------------------------
        new cdk.CfnOutput(this, "UserPoolId", {
            value: this.userPool.userPoolId,
            description: "Cognito User Pool ID",
            exportName: `baseline-${envName}-user-pool-id`,
        });

        new cdk.CfnOutput(this, "UserPoolArn", {
            value: this.userPool.userPoolArn,
            description: "Cognito User Pool ARN",
            exportName: `baseline-${envName}-user-pool-arn`,
        });

        new cdk.CfnOutput(this, "UserPoolClientId", {
            value: this.userPoolClient.userPoolClientId,
            description: "Cognito User Pool Client ID",
            exportName: `baseline-${envName}-user-pool-client-id`,
        });

        new cdk.CfnOutput(this, "UserPoolDomainUrl", {
            value: `https://baseline-${envName}-${this.account}.auth.${this.region}.amazoncognito.com`,
            description: "Cognito Hosted UI Domain URL",
            exportName: `baseline-${envName}-user-pool-domain`,
        });

        // Tags
        cdk.Tags.of(this).add("Project", "baseline-aws");
        cdk.Tags.of(this).add("Environment", envName);
        cdk.Tags.of(this).add("ManagedBy", "CDK");
    }
}
