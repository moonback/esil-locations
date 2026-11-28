-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "effectivePrice" DECIMAL(10,2);

-- CreateIndex
CREATE INDEX "Product_status_effectivePrice_idx" ON "Product"("status", "effectivePrice");
