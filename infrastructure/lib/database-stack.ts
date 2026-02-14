import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import { Construct } from "constructs";

export interface DatabaseStackProps extends cdk.StackProps {
    readonly envName: string;
}

export class DatabaseStack extends cdk.Stack {
    public readonly table: dynamodb.Table;

    constructor(scope: Construct, id: string, props: DatabaseStackProps) {
        super(scope, id, props);

        const { envName } = props;

        // ---------------------------------------------------------------
        // Single-Table Design — Users Table
        // ---------------------------------------------------------------
        this.table = new dynamodb.Table(this, "UsersTable", {
            tableName: `baseline-${envName}-users`,

            // Primary key — single-table design
            partitionKey: {
                name: "PK",
                type: dynamodb.AttributeType.STRING,
            },
            sortKey: {
                name: "SK",
                type: dynamodb.AttributeType.STRING,
            },

            // Billing — on-demand for serverless / free tier
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,

            // Point-in-time recovery
            pointInTimeRecovery: true,

            // Encryption — AWS-managed
            encryption: dynamodb.TableEncryption.AWS_MANAGED,

            // Removal policy — RETAIN in prod, DESTROY in dev
            removalPolicy:
                envName === "prod"
                    ? cdk.RemovalPolicy.RETAIN
                    : cdk.RemovalPolicy.DESTROY,
        });

        // ---------------------------------------------------------------
        // GSI1 — Email Lookups
        // ---------------------------------------------------------------
        this.table.addGlobalSecondaryIndex({
            indexName: "GSI1",
            partitionKey: {
                name: "GSI1PK",
                type: dynamodb.AttributeType.STRING,
            },
            sortKey: {
                name: "GSI1SK",
                type: dynamodb.AttributeType.STRING,
            },
            projectionType: dynamodb.ProjectionType.ALL,
        });

        // ---------------------------------------------------------------
        // CloudFormation Outputs
        // ---------------------------------------------------------------
        new cdk.CfnOutput(this, "TableName", {
            value: this.table.tableName,
            description: "DynamoDB Users table name",
            exportName: `baseline-${envName}-table-name`,
        });

        new cdk.CfnOutput(this, "TableArn", {
            value: this.table.tableArn,
            description: "DynamoDB Users table ARN",
            exportName: `baseline-${envName}-table-arn`,
        });

        // Tags
        cdk.Tags.of(this).add("Project", "baseline-aws");
        cdk.Tags.of(this).add("Environment", envName);
        cdk.Tags.of(this).add("ManagedBy", "CDK");
    }
}
