package vn.library.loan;

import java.math.BigDecimal;

/** Quy định mượn đang áp dụng (FSD mục 5). */
public record LoanRules(
        int loanDays,
        int maxBooksStudent,
        int maxBooksLecturer,
        long finePerDay,
        BigDecimal damageFineRate,
        BigDecimal lostFineRate,
        int holdDays,
        int maxRenewals) {}
