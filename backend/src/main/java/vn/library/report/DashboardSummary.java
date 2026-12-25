package vn.library.report;

record DashboardSummary(
        long totalBooks,
        long totalCopies,
        long borrowedCopies,
        long overdueItems,
        long activeReaders,
        long unpaidFineAmount) {}
