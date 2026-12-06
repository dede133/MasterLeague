ALTER TABLE "competitions" ALTER COLUMN "win_points" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "competitions" ALTER COLUMN "draw_points" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "competitions" ALTER COLUMN "loss_points" DROP NOT NULL;