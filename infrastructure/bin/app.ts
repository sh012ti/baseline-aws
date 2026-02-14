#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { AuthStack } from "../lib/auth-stack";
import { DatabaseStack } from "../lib/database-stack";

const app = new cdk.App();

// Read environment from CDK context, default to "dev"
const envName = app.node.tryGetContext("env") ?? "dev";

// AWS environment — uses the CLI profile's account/region
const awsEnv: cdk.Environment = {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
};

// ---------------------------------------------------------------
// Auth Stack
// ---------------------------------------------------------------
new AuthStack(app, `Baseline-Auth-${envName}`, {
    env: awsEnv,
    envName,
    description: `Baseline AWS — Cognito authentication (${envName})`,
});

// ---------------------------------------------------------------
// Database Stack
// ---------------------------------------------------------------
new DatabaseStack(app, `Baseline-Database-${envName}`, {
    env: awsEnv,
    envName,
    description: `Baseline AWS — DynamoDB tables (${envName})`,
});

app.synth();
